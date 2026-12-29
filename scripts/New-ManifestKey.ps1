# Creates a self-signed code-signing key (without a password) for signing VSTO manifests.
param([Parameter(Mandatory)][string]$Path)
$ErrorActionPreference = 'Stop'

$rsa = New-Object System.Security.Cryptography.RSACng 3072
$request = New-Object System.Security.Cryptography.X509Certificates.CertificateRequest(
    'CN=ChemFormatter (self-signed)', $rsa,
    [System.Security.Cryptography.HashAlgorithmName]::SHA256,
    [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)

$usage = New-Object System.Security.Cryptography.OidCollection
[void]$usage.Add((New-Object System.Security.Cryptography.Oid '1.3.6.1.5.5.7.3.3')) # code signing
$request.CertificateExtensions.Add(
    (New-Object System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension($usage, $false)))
$request.CertificateExtensions.Add(
    (New-Object System.Security.Cryptography.X509Certificates.X509KeyUsageExtension('DigitalSignature', $true)))

$now = [DateTimeOffset]::UtcNow
$certificate = $request.CreateSelfSigned($now.AddDays(-1), $now.AddYears(10))

# CreateNew: never overwrite a key, even when projects build in parallel.
$bytes = $certificate.Export('Pfx')
try {
    $file = [System.IO.File]::Open($Path, 'CreateNew')
    try { $file.Write($bytes, 0, $bytes.Length) } finally { $file.Dispose() }
    Write-Host "Created $Path"
}
catch [System.IO.IOException] {
    if (-not (Test-Path -LiteralPath $Path)) { throw }
}
