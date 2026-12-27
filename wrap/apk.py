"""Signs an Android app with nothing but Python: APK Signature Scheme v2, as
described at https://source.android.com/docs/security/features/apksigning/v2"""
import hashlib, json, os, pathlib, secrets, struct, sys

SHA256 = bytes.fromhex('3031300d060960864801650304020105000420')  # what PKCS#1 v1.5 puts before the hash


def key_file():
    home = pathlib.Path.home()
    if sys.platform == 'win32':
        base = pathlib.Path(os.environ.get('LOCALAPPDATA') or home / 'AppData' / 'Local')
    else:
        base = pathlib.Path(os.environ.get('XDG_DATA_HOME') or home / '.local' / 'share')
    return base / 'swing-game' / 'android-key.json'


def key():
    """The same key every time, so that a new version installs over the old one."""
    path = key_file()
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as f:
            json.dump(new_key(), f)
        print(f'Made the key that signs your app: {path}\nKeep that file. Without it a new version cannot replace the one on your phone.')
    return json.loads(path.read_text())


def new_key():
    e = 65537
    while True:
        p, q = prime(1024), prime(1024)
        if p != q and (p - 1) % e and (q - 1) % e:
            return {'n': p * q, 'e': e, 'd': pow(e, -1, (p - 1) * (q - 1))}


def prime(bits):
    while True:
        n = secrets.randbits(bits) | 3 << bits - 2 | 1
        if all(n % p for p in (3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37)) and all(probably(n) for _ in range(40)):
            return n


def probably(n):  # Miller-Rabin
    d, s = n - 1, 0
    while d % 2 == 0:
        d, s = d // 2, s + 1
    x = pow(secrets.randbelow(n - 3) + 2, d, n)
    if x in (1, n - 1):
        return True
    for _ in range(s - 1):
        x = x * x % n
        if x == n - 1:
            return True
    return False


def rsa(k, data):
    size = (k['n'].bit_length() + 7) // 8
    tail = SHA256 + hashlib.sha256(data).digest()
    padded = b'\0\1' + b'\xff' * (size - 3 - len(tail)) + b'\0' + tail
    return pow(int.from_bytes(padded, 'big'), k['d'], k['n']).to_bytes(size, 'big')


def der(tag, *parts):
    body = b''.join(parts)
    size = len(body)
    if size < 128:
        return bytes([tag, size]) + body
    length = size.to_bytes((size.bit_length() + 7) // 8, 'big')
    return bytes([tag, 128 | len(length)]) + length + body


def number(n):
    return der(2, n.to_bytes(n.bit_length() // 8 + 1, 'big'))


def public(k):
    algorithm = der(0x30, bytes.fromhex('06092a864886f70d0101010500'))
    return der(0x30, algorithm, der(3, b'\0', der(0x30, number(k['n']), number(k['e']))))


def certificate(k):
    algorithm = der(0x30, bytes.fromhex('06092a864886f70d01010b0500'))
    name = der(0x30, der(0x31, der(0x30, bytes.fromhex('0603550403'), der(12, b'Swing'))))
    dates = der(0x30, der(23, b'260101000000Z'), der(23, b'490101000000Z'))
    body = der(0x30, der(0xa0, number(2)), number(1), algorithm, name, dates, name, public(k))
    return der(0x30, body, algorithm, der(3, b'\0', rsa(k, body)))


def sized(*parts):
    body = b''.join(parts)
    return struct.pack('<I', len(body)) + body


def sign(path):
    k = key()
    data = path.read_bytes()
    end = data.rindex(b'PK\5\6')
    middle = struct.unpack_from('<I', data, end + 16)[0]  # where the list of files starts
    chunks = [part[i:i + 2 ** 20] for part in (data[:middle], data[middle:end], data[end:]) for i in range(0, len(part), 2 ** 20)]
    hashes = b''.join(hashlib.sha256(b'\xa5' + struct.pack('<I', len(c)) + c).digest() for c in chunks)
    digest = hashlib.sha256(b'\x5a' + struct.pack('<I', len(chunks)) + hashes).digest()
    method = struct.pack('<I', 0x0103)  # RSA with SHA-256
    signed = sized(sized(method, sized(digest))) + sized(sized(certificate(k))) + sized()
    signer = sized(signed) + sized(sized(method, sized(rsa(k, signed)))) + sized(public(k))
    pair = struct.pack('<I', 0x7109871a) + sized(sized(signer))
    pair = struct.pack('<Q', len(pair)) + pair
    size = struct.pack('<Q', len(pair) + 24)
    block = size + pair + size + b'APK Sig Block 42'
    tail = data[end:end + 16] + struct.pack('<I', middle + len(block)) + data[end + 20:]
    path.write_bytes(data[:middle] + block + data[middle:end] + tail)
