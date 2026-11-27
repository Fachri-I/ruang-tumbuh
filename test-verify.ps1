$wc = New-Object Net.WebClient
$wc.Headers.Add('Content-Type','application/json')
$wc.Headers.Add('Origin','http://localhost:3000')
$result = $wc.UploadString('http://localhost:4000/api/v1/auth/verify-email','POST','{"token":"_HaZfBVAPq1yUk8TI_PwT63zqqLKzCGlS2isGPYr3s0"}')
Write-Host $result