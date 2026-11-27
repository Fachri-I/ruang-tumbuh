$wc = New-Object Net.WebClient
$wc.Headers.Add('Content-Type','application/json')
$wc.Headers.Add('Origin','http://localhost:3000')
$result = $wc.UploadString('http://localhost:4000/api/v1/auth/reset-password','POST','{"token":"FWQIoyo86UUQ0R1gpIVaXMsvKbq0jm3PdqObCvSkFUM","password":"PasswordBaru#2026","passwordConfirm":"PasswordBaru#2026"}')
Write-Host $result