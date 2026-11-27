#!/bin/bash
# LocalStack S3 initialization script
# Creates buckets and configures CORS for Ruang Tumbuh

set -e

echo "Waiting for LocalStack S3 to be ready..."
until awslocal s3 ls >/dev/null 2>&1; do
  sleep 1
done

echo "Creating buckets..."
awslocal s3 mb s3://ruang-tumbuh-posters
awslocal s3 mb s3://ruang-tumbuh-legal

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
}'

echo "Configuring CORS for posters bucket..."
awslocal s3api put-bucket-cors --bucket ruang-tumbuh-posters --cors-configuration '{
  "CORSRules": [
    {
      "AllowedOrigins": ["http://localhost:3000", "http://admin.localhost:3000"],
      "AllowedMethods": ["GET", "HEAD", "PUT"],
      "AllowedHeaders": ["Content-Type", "Content-Length", "Range"],
      "ExposeHeaders": ["ETag", "Content-Length", "Content-Range"],
      "MaxAgeSeconds": 3000
    }
  ]
}'

echo "Configuring CORS for legal bucket..."
awslocal s3api put-bucket-cors --bucket ruang-tumbuh-legal --cors-configuration '{
  "CORSRules": [
    {
      "AllowedOrigins": ["http://localhost:3000", "http://admin.localhost:3000"],
      "AllowedMethods": ["GET", "HEAD", "PUT"],
      "AllowedHeaders": ["Content-Type", "Content-Length", "Range"],
      "ExposeHeaders": ["ETag", "Content-Length", "Content-Range"],
      "MaxAgeSeconds": 3000
    }
  ]
}'

echo "S3 initialization complete!"