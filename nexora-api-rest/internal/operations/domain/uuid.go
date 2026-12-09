package domain

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"strings"
)

// UUID represents a canonical 36-character RFC 4122 identifier generated for operational processes.
type UUID string

// NewUUID generates a random RFC 4122 version 4 UUID using crypto/rand.
func NewUUID() (UUID, error) {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", fmt.Errorf("generate uuid v4: %w", err)
	}
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80

	var buf [36]byte
	hex.Encode(buf[0:8], b[0:4])
	buf[8] = '-'
	hex.Encode(buf[9:13], b[4:6])
	buf[13] = '-'
	hex.Encode(buf[14:18], b[6:8])
	buf[18] = '-'
	hex.Encode(buf[19:23], b[8:10])
	buf[23] = '-'
	hex.Encode(buf[24:36], b[10:16])

	return UUID(strings.ToLower(string(buf[:]))), nil
}

// ParseUUID validates and normalizes a canonical 36-character UUID string.
func ParseUUID(raw string) (UUID, bool) {
	trimmed := strings.ToLower(strings.TrimSpace(raw))
	if !isCanonicalUUID(trimmed) {
		return "", false
	}
	return UUID(trimmed), true
}

// String returns the canonical string representation of the UUID.
func (u UUID) String() string {
	return string(u)
}

// IsZero reports whether the UUID is empty.
func (u UUID) IsZero() bool {
	return strings.TrimSpace(string(u)) == ""
}

// EntityID identifies an external hotel entity (room or responsible staff member).
// In accordance with repository conventions, Nexora stores primary keys as VARCHAR(36)
// containing either canonical 36-character UUIDs or 16-character lowercase hex IDs.
type EntityID string

// ParseEntityID validates and normalizes an entity reference identifier.
func ParseEntityID(raw string) (EntityID, bool) {
	trimmed := strings.ToLower(strings.TrimSpace(raw))
	if isCanonicalUUID(trimmed) || isHex16(trimmed) {
		return EntityID(trimmed), true
	}
	return "", false
}

// String returns the string value of the EntityID.
func (id EntityID) String() string {
	return string(id)
}

func isCanonicalUUID(s string) bool {
	if len(s) != 36 {
		return false
	}
	for i := 0; i < 36; i++ {
		switch i {
		case 8, 13, 18, 23:
			if s[i] != '-' {
				return false
			}
		default:
			if !isLowerHexChar(s[i]) {
				return false
			}
		}
	}
	return true
}

func isHex16(s string) bool {
	if len(s) != 16 {
		return false
	}
	for i := 0; i < 16; i++ {
		if !isLowerHexChar(s[i]) {
			return false
		}
	}
	return true
}

func isLowerHexChar(c byte) bool {
	return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f')
}
