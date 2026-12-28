package main

import (
	"bytes"
	"crypto"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/binary"
	"errors"
	"fmt"
	"math/big"
	"os"
	"time"

	"github.com/pavlo-v-chernykh/keystore-go/v4"
	"software.sslmate.com/src/go-pkcs12"
)

type key struct {
	signer crypto.Signer
	chain  [][]byte // certificates, the key's own first
}

func openKey(path string) (*key, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	old := bytes.HasPrefix(data, []byte{0xfe, 0xed, 0xfe, 0xed}) // the format Java used up to version 8
	if !old {
		if k, err := openPKCS12(data, ""); err == nil {
			return k, nil
		}
	}
	for try := 0; try < 3; try++ {
		word := password("Password of the key file (it stays hidden):")
		var k *key
		if old {
			k, err = openJKS(data, word)
		} else {
			k, err = openPKCS12(data, word)
		}
		if err == nil {
			return k, nil
		}
		if !errors.Is(err, errPassword) {
			return nil, err
		}
		fmt.Println("That password does not fit.")
	}
	return nil, errPassword
}

var errPassword = errors.New("the password does not fit")

func openPKCS12(data []byte, word string) (*key, error) {
	private, own, more, err := pkcs12.DecodeChain(data, word)
	if errors.Is(err, pkcs12.ErrIncorrectPassword) || errors.Is(err, pkcs12.ErrDecryption) {
		return nil, errPassword
	}
	if err != nil {
		return nil, fmt.Errorf("this key file cannot be read (%w)", err)
	}
	chain := [][]byte{own.Raw}
	for _, c := range more {
		chain = append(chain, c.Raw)
	}
	return newKey(private, chain)
}

func openJKS(data []byte, word string) (*key, error) {
	store := keystore.New()
	if err := store.Load(bytes.NewReader(data), []byte(word)); err != nil {
		return nil, errPassword
	}
	var names []string
	for _, name := range store.Aliases() {
		if store.IsPrivateKeyEntry(name) {
			names = append(names, name)
		}
	}
	if len(names) == 0 {
		return nil, errors.New("there is no private key in that file")
	}
	name := names[0]
	if len(names) > 1 {
		name = names[choose("Which key in that file?", names...)]
	}
	entry, err := store.GetPrivateKeyEntry(name, []byte(word))
	if err != nil {
		if entry, err = store.GetPrivateKeyEntry(name, []byte(password("The key inside has its own password:"))); err != nil {
			return nil, errPassword
		}
	}
	private, err := x509.ParsePKCS8PrivateKey(entry.PrivateKey)
	if err != nil {
		return nil, err
	}
	var chain [][]byte
	for _, c := range entry.CertificateChain {
		chain = append(chain, c.Content)
	}
	return newKey(private, chain)
}

func newPKCS12() ([]byte, error) {
	private, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		return nil, err
	}
	about := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "Infall"},
		NotBefore: time.Now().Add(-24 * time.Hour), NotAfter: time.Now().AddDate(30, 0, 0)}
	raw, err := x509.CreateCertificate(rand.Reader, about, about, private.Public(), private)
	if err != nil {
		return nil, err
	}
	own, err := x509.ParseCertificate(raw)
	if err != nil {
		return nil, err
	}
	return pkcs12.Modern.Encode(private, own, nil, "")
}

func newKey(private any, chain [][]byte) (*key, error) {
	switch p := private.(type) {
	case *rsa.PrivateKey:
		return &key{p, chain}, nil
	case *ecdsa.PrivateKey:
		if p.Curve == elliptic.P256() {
			return &key{p, chain}, nil
		}
	}
	return nil, errors.New("this kind of key is not supported, only RSA and EC P-256")
}

func u32(n int) []byte { return binary.LittleEndian.AppendUint32(nil, uint32(n)) }
func u64(n int) []byte { return binary.LittleEndian.AppendUint64(nil, uint64(n)) }

func sized(parts ...[]byte) []byte {
	body := bytes.Join(parts, nil)
	return append(u32(len(body)), body...)
}

// APK Signature Scheme v2: https://source.android.com/docs/security/features/apksigning/v2
func sign(path string, k *key) error {
	data, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	end := bytes.LastIndex(data, []byte("PK\x05\x06"))
	if end < 0 || end+22 > len(data) {
		return errors.New("the app is not a proper package")
	}
	middle := int(binary.LittleEndian.Uint32(data[end+16:])) // where the list of files starts

	var hashes []byte
	count := 0
	for _, part := range [][]byte{data[:middle], data[middle:end], data[end:]} {
		for len(part) > 0 {
			n := min(len(part), 1<<20)
			sum := sha256.Sum256(append(append([]byte{0xa5}, u32(n)...), part[:n]...))
			hashes = append(hashes, sum[:]...)
			part = part[n:]
			count++
		}
	}
	digest := sha256.Sum256(append(append([]byte{0x5a}, u32(count)...), hashes...))

	method := u32(0x0103) // RSA with SHA-256
	if _, ok := k.signer.(*ecdsa.PrivateKey); ok {
		method = u32(0x0201) // ECDSA with SHA-256
	}
	var chain []byte
	for _, c := range k.chain {
		chain = append(chain, sized(c)...)
	}
	signed := bytes.Join([][]byte{sized(sized(method, sized(digest[:]))), sized(chain), sized()}, nil)
	sum := sha256.Sum256(signed)
	signature, err := k.signer.Sign(rand.Reader, sum[:], crypto.SHA256)
	if err != nil {
		return err
	}
	public, err := x509.MarshalPKIXPublicKey(k.signer.Public())
	if err != nil {
		return err
	}
	signer := sized(sized(signed), sized(sized(method, sized(signature))), sized(public))
	pair := append(u32(0x7109871a), sized(signer)...)
	size := u64(8 + len(pair) + 24)
	block := bytes.Join([][]byte{size, u64(len(pair)), pair, size, []byte("APK Sig Block 42")}, nil)

	tail := bytes.Clone(data[end:])
	copy(tail[16:], u32(middle+len(block)))
	return os.WriteFile(path, bytes.Join([][]byte{data[:middle], block, data[middle:end], tail}, nil), 0o644)
}
