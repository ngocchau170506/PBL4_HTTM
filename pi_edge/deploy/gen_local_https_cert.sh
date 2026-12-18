#!/usr/bin/env bash
# Generate iOS/Android-compliant local Root CA + 390-day TLS server certificate for Raspberry Pi 4
# Fixed Offline HTTPS URL: https://raspberrypi.local:8443/driver
# 1-Tap iOS Root CA Install: http://raspberrypi.local:8080/ca.cer
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CERT_DIR="${SCRIPT_DIR}/certs"
mkdir -p "${CERT_DIR}"
chmod 700 "${CERT_DIR}"

CA_KEY="${CERT_DIR}/pi_ai_root_ca.key"
CA_CRT="${CERT_DIR}/pi_ai_root_ca.crt"
CA_CER="${CERT_DIR}/pi_ai_root_ca.cer"
SRV_KEY="${CERT_DIR}/server.key"
SRV_CSR="${CERT_DIR}/server.csr"
SRV_CRT="${CERT_DIR}/server.crt"
EXT_CFG="${CERT_DIR}/server_ext.cnf"

# Detect current Pi IPv4 addresses to include in SANs alongside fixed raspberrypi.local
CUR_IPS="$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' || true)"

# 1. Generate persistent Local Root CA (only once, unless FORCE_NEW_CA=1)
if [ ! -f "${CA_KEY}" ] || [ ! -f "${CA_CRT}" ] || [ "${FORCE_NEW_CA:-0}" = "1" ]; then
  echo "[PI_AI TLS] Creating new Local Root CA (valid 10 years)..."
  CA_CNF="${CERT_DIR}/ca_ext.cnf"
  cat > "${CA_CNF}" <<'EOF'
[req]
distinguished_name = dn
x509_extensions = v3_ca
prompt = no

[dn]
C = VN
O = PI_AI Edge Local
CN = PI_AI Local Root CA

[v3_ca]
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always,issuer
basicConstraints = critical, CA:TRUE, pathlen:0
keyUsage = critical, digitalSignature, cRLSign, keyCertSign
EOF
  openssl genrsa -out "${CA_KEY}" 2048 >/dev/null 2>&1
  chmod 600 "${CA_KEY}"
  openssl req -x509 -new -nodes -key "${CA_KEY}" -sha256 -days 3650 \
    -out "${CA_CRT}" -config "${CA_CNF}"
  # Export DER-encoded .cer (cleanest format for iOS Safari 1-tap profile install)
  openssl x509 -in "${CA_CRT}" -outform DER -out "${CA_CER}"
  rm -f "${CA_CNF}"
else
  echo "[PI_AI TLS] Reusing existing Local Root CA: ${CA_CRT}"
  if [ ! -f "${CA_CER}" ]; then
    openssl x509 -in "${CA_CRT}" -outform DER -out "${CA_CER}"
  fi
fi

# 2. Generate 390-day Server Leaf Certificate (strictly <= 398 days for Apple iOS TLS policy!)
echo "[PI_AI TLS] Generating 390-day server certificate for raspberrypi.local & LAN IPs..."
cat > "${EXT_CFG}" <<'EOF'
authorityKeyIdentifier = keyid,issuer
basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = @alt_names

[alt_names]
DNS.1 = raspberrypi.local
DNS.2 = raspberrypi
DNS.3 = localhost
IP.1 = 127.0.0.1
IP.2 = 192.168.1.2
IP.3 = 192.168.1.4
IP.4 = 172.20.10.2
IP.5 = 192.168.137.7
EOF

IP_IDX=6
for ip in ${CUR_IPS}; do
  case "${ip}" in
    127.0.0.1|192.168.1.2|192.168.1.4|172.20.10.2|192.168.137.7|192.168.1.209)
      ;;
    *)
      echo "IP.${IP_IDX} = ${ip}" >> "${EXT_CFG}"
      IP_IDX=$((IP_IDX + 1))
      ;;
  esac
done

openssl genrsa -out "${SRV_KEY}" 2048 >/dev/null 2>&1
chmod 600 "${SRV_KEY}"
openssl req -new -key "${SRV_KEY}" -subj "/C=VN/O=PI_AI Edge/CN=raspberrypi.local" -out "${SRV_CSR}"
openssl x509 -req -in "${SRV_CSR}" -CA "${CA_CRT}" -CAkey "${CA_KEY}" -CAcreateserial \
  -out "${SRV_CRT}" -days 390 -sha256 -extfile "${EXT_CFG}" >/dev/null 2>&1
chmod 644 "${SRV_CRT}" "${CA_CRT}" "${CA_CER}"
rm -f "${SRV_CSR}" "${EXT_CFG}"

echo "[PI_AI TLS] OK! Generated:"
echo "  - Root CA (install on phone): ${CA_CER}"
echo "  - Server cert (390 days):     ${SRV_CRT}"
openssl x509 -in "${SRV_CRT}" -noout -subject -dates -ext subjectAltName | sed 's/^/  /'
