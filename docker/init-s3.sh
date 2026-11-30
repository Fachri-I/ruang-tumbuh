#!/bin/bash
# LocalStack S3 initialization script
# Creates buckets and configures CORS for Ruang Tumbuh

echo "Waiting for LocalStack S3 to be ready..."
until awslocal s3 ls >/dev/null 2>&1; do
  sleep 1
done

echo "Creating buckets..."
awslocal s3 mb s3://ruang-tumbuh-posters 2>/dev/null || true
awslocal s3 mb s3://ruang-tumbuh-legal 2>/dev/null || true

echo "Setting bucket policies (public read for posters)..."
awslocal s3api put-bucket-policy --bucket ruang-tumbuh-posters --policy '{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::ruang-tumbuh-posters/*"
    }
  ]
}' 2>/dev/null || true

echo "Configuring CORS for posters bucket..."
awslocal s3api put-bucket-cors --bucket ruang-tumbuh-posters --cors-configuration '{
  "CORSRules": [
    {
      "AllowedOrigins": ["*"],
      "AllowedMethods": ["GET", "HEAD", "PUT", "POST", "DELETE"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag", "Content-Length", "Content-Range"],
      "MaxAgeSeconds": 3000
    }
  ]
}' 2>/dev/null || true

echo "Configuring CORS for legal bucket..."
awslocal s3api put-bucket-cors --bucket ruang-tumbuh-legal --cors-configuration '{
  "CORSRules": [
    {
      "AllowedOrigins": ["*"],
      "AllowedMethods": ["GET", "HEAD", "PUT", "POST", "DELETE"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag", "Content-Length", "Content-Range"],
      "MaxAgeSeconds": 3000
    }
  ]
}' 2>/dev/null || true

echo "S3 initialization complete!"