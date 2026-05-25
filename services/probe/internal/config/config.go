package config

import (
	"errors"
	"os"
	"strconv"
	"time"
)

type Config struct {
	Listen        string
	Upstream      string
	APIURL        string
	APIKey        string
	AgentID       string
	BatchSize     int
	BatchInterval time.Duration
	RedactPII     bool
	TLSCert       string
	TLSKey        string
}

func Load() (*Config, error) {
	c := &Config{
		Listen:        getenv("PROBE_LISTEN", ":8443"),
		Upstream:      getenv("PROBE_UPSTREAM", "https://api.openai.com"),
		APIURL:        getenv("MYTHONOS_API_URL", "http://localhost:8080"),
		APIKey:        os.Getenv("MYTHONOS_API_KEY"),
		AgentID:       os.Getenv("MYTHONOS_AGENT_ID"),
		BatchSize:     getint("PROBE_BATCH_SIZE", 100),
		BatchInterval: time.Duration(getint("PROBE_BATCH_INTERVAL_SEC", 5)) * time.Second,
		RedactPII:     getbool("PROBE_REDACT_PII", true),
		TLSCert:       os.Getenv("PROBE_TLS_CERT"),
		TLSKey:        os.Getenv("PROBE_TLS_KEY"),
	}
	if c.APIKey == "" {
		return nil, errors.New("MYTHONOS_API_KEY is required")
	}
	if c.AgentID == "" {
		return nil, errors.New("MYTHONOS_AGENT_ID is required")
	}
	return c, nil
}

func getenv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func getint(k string, def int) int {
	if v := os.Getenv(k); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return def
}

func getbool(k string, def bool) bool {
	if v := os.Getenv(k); v != "" {
		if b, err := strconv.ParseBool(v); err == nil {
			return b
		}
	}
	return def
}
