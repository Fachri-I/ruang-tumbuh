$wc = New-Object Net.WebClient
$wc.Headers.Add('Content-Type','application/json')
$wc.Headers.Add('Origin','http://localhost:3000')
$result = $wc.UploadString('http://localhost:4000/api/v1/auth/forgot-password','POST','{"email":"test.student2@example.com"}')
Write-Host $result