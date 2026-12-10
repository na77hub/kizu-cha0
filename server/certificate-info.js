// server/certificate-info.js
import { X509Certificate } from "node:crypto";

const formatName = (name) => name.split("\n").join(", ");

// 起動時に表示する、使っているサーバ証明書の情報。pem に複数あれば先頭（サーバ証明書）を見る。
export function describeCertificate(file, pem, now = new Date()) {
  const certificate = new X509Certificate(pem);
  const validTo = new Date(certificate.validTo);
  const lines = [
    `TLS certificate: ${file}`,
    `  発行先: ${formatName(certificate.subject)}`,
    `  発行者: ${formatName(certificate.issuer)}`,
    `  有効期限: ${validTo.toISOString()}`,
  ];
  if (certificate.checkIssued(certificate)) {
    lines.push("  注意: 自己署名の証明書です。ブラウザに警告が表示されます。");
  }
  if (validTo < now) lines.push("  注意: 有効期限が切れています。");
  return lines;
}
