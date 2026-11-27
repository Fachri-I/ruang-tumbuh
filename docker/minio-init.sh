#!/bin/bash
# LocalStack S3 bucket initialization script

awslocal s3 mb s3://ruang-tumbuh-posters --region us-east-1 2>/dev/null || true
awslocal s3 mb s3://ruang-tumbuh-legal --region us-east-1 2>/dev/null || true

# Set public read for posters bucket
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

# CORS configuration for both buckets
awslocal s3api put-bucket-cors --bucket ruang-tumbuh-posters --cors-configuration '{
  "CORSRules": [
    {
      "AllowedHeaders": ["*"],
      "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
      "AllowedOrigins": ["*"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3600
    }
  ]
}' 2>/dev/null || true

awslocal s3api put-bucket-cors --bucket ruang-tumbuh-legal --cors-configuration '{
  "CORSRules": [
    {
      "AllowedHeaders": ["*"],
      "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
      "AllowedOrigins": ["*"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3600
    }
  ]
}' 2>/dev/null || true