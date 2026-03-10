# Post-Deployment Checklist for c4ismanaged.com

## ✅ Immediate Actions (After Stack Update Completes)

### 1. Verify Certificate Status
```bash
# Get certificate ARN
CERT_ARN=$(aws cloudformation describe-stacks \
  --stack-name c4ismanaged-frontend \
  --query "Stacks[0].Outputs[?OutputKey=='CertificateArn'].OutputValue" \
  --output text)

# Check certificate status (should be ISSUED)
aws acm describe-certificate \
  --certificate-arn "$CERT_ARN" \
  --region us-east-1 \
  --query "Certificate.Status" \
  --output text
```

Expected: `ISSUED`

### 2. Verify DNS Records
```bash
# Check Route 53 records
aws route53 list-resource-record-sets \
  --hosted-zone-id Z06517191C2T97LEWBQ98 \
  --query "ResourceRecordSets[?Name=='c4ismanaged.com.' || Name=='www.c4ismanaged.com.']" \
  --output table

# Test DNS resolution
dig c4ismanaged.com
dig www.c4ismanaged.com
```

Expected: Both should resolve to CloudFront domain (ending in .cloudfront.net)

### 3. Get CloudFront Distribution ID
```bash
CLOUDFRONT_ID=$(aws cloudformation describe-stacks \
  --stack-name c4ismanaged-frontend \
  --query "Stacks[0].Outputs[?OutputKey=='CloudFrontDistributionId'].OutputValue" \
  --output text)

echo "CloudFront Distribution ID: $CLOUDFRONT_ID"
```

### 4. Deploy Frontend to S3
```bash
# Get S3 bucket name
BUCKET_NAME=$(aws cloudformation describe-stacks \
  --stack-name c4ismanaged-frontend \
  --query "Stacks[0].Outputs[?OutputKey=='FrontendBucketName'].OutputValue" \
  --output text)

# Sync frontend files
cd /Users/natewardy/Desktop/projects/C4ISmanaged
aws s3 sync ./frontend s3://$BUCKET_NAME/ --delete

echo "Frontend deployed to: $BUCKET_NAME"
```

### 5. Invalidate CloudFront Cache
```bash
# Create cache invalidation
aws cloudfront create-invalidation \
  --distribution-id $CLOUDFRONT_ID \
  --paths "/*"
```

This ensures CloudFront serves the latest content.

### 6. Update Frontend Config (if needed)
If your frontend config.json references the old CloudFront domain, update it:

```bash
# Current config
cat frontend/config.json

# The apiUrl should point to your API Gateway, not CloudFront
# Example:
# {
#   "apiUrl": "https://3l63gr0of8.execute-api.us-east-2.amazonaws.com/dev",
#   "region": "us-east-2",
#   ...
# }
```

## 🧪 Testing

### Test HTTP → HTTPS Redirect
```bash
curl -I http://c4ismanaged.com
# Should return: 301 or 302 redirect to https://
```

### Test HTTPS Access
```bash
# Test main domain
curl -I https://c4ismanaged.com
# Should return: 200 OK

# Test www subdomain
curl -I https://www.c4ismanaged.com
# Should return: 200 OK
```

### Test SSL Certificate
```bash
# Check certificate details
openssl s_client -connect c4ismanaged.com:443 -servername c4ismanaged.com < /dev/null | grep -E 'subject|issuer'
```

Should show:
- Subject: CN=c4ismanaged.com
- Issuer: Amazon (or similar)

### Browser Testing
Open in multiple browsers:
- https://c4ismanaged.com
- https://www.c4ismanaged.com
- http://c4ismanaged.com (should redirect to https)

Check:
- ✅ No SSL warnings
- ✅ Page loads correctly
- ✅ Login works
- ✅ All assets load (check DevTools Console)

## 🔧 Troubleshooting

### DNS Not Resolving
**Issue:** `dig c4ismanaged.com` doesn't return CloudFront address

**Solutions:**
1. Wait longer (DNS can take up to 48 hours, usually 5-15 minutes)
2. Clear local DNS cache:
   ```bash
   sudo dscacheutil -flushcache
   sudo killall -HUP mDNSResponder
   ```
3. Try public DNS: `dig @8.8.8.8 c4ismanaged.com`

### Certificate Not Issued
**Issue:** Certificate status is `PENDING_VALIDATION`

**Solutions:**
1. Wait up to 30 minutes
2. Verify DNS records in Route 53:
   ```bash
   aws route53 list-resource-record-sets \
     --hosted-zone-id Z06517191C2T97LEWBQ98 \
     --output table
   ```
3. Look for CNAME records for certificate validation
4. If stuck, check CloudFormation events for errors

### 403 Forbidden Error
**Issue:** Website shows 403 Forbidden

**Solutions:**
1. Check if frontend files are deployed to S3
2. Verify S3 bucket policy allows CloudFront OAI access
3. Check CloudFront cache behavior settings
4. Invalidate CloudFront cache

### Mixed Content Warnings
**Issue:** Browser shows "insecure content" warnings

**Solutions:**
1. Ensure all resources (CSS, JS, images) use HTTPS URLs
2. Check frontend code for hardcoded HTTP URLs
3. Update API calls to use HTTPS

### Old Content Showing
**Issue:** Website shows old/cached content

**Solution:**
```bash
# Invalidate CloudFront cache
aws cloudfront create-invalidation \
  --distribution-id $CLOUDFRONT_ID \
  --paths "/*"

# Force refresh in browser
# Chrome/Firefox: Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)
```

## 📊 Monitoring

### Check CloudFront Metrics
AWS Console → CloudFront → Your Distribution → Monitoring

Watch for:
- Requests
- Bytes downloaded
- Error rate (4xx, 5xx)

### Check Certificate Expiry
```bash
aws acm describe-certificate \
  --certificate-arn "$CERT_ARN" \
  --region us-east-1 \
  --query "Certificate.NotAfter"
```

AWS automatically renews certificates before expiry.

## 🎉 Success Indicators

You're all set when:
- ✅ Certificate status = ISSUED
- ✅ DNS resolves to CloudFront
- ✅ https://c4ismanaged.com loads without errors
- ✅ https://www.c4ismanaged.com loads without errors
- ✅ HTTP redirects to HTTPS
- ✅ No SSL certificate warnings
- ✅ All frontend functionality works

## 📝 Next Steps

1. **Update Documentation:** Update any docs with the new domain
2. **Update Links:** Update links in emails, marketing materials, etc.
3. **Set up Monitoring:** Consider CloudWatch alarms for 5xx errors
4. **SEO:** Update Google Search Console with new domain
5. **Analytics:** Update Google Analytics or other tracking tools
6. **Social Media:** Update social media links
7. **Email:** Update email signatures if applicable

## 🔗 Useful Commands Reference

```bash
# Quick status check
aws cloudformation describe-stacks --stack-name c4ismanaged-frontend --query "Stacks[0].StackStatus"

# View all outputs
aws cloudformation describe-stacks --stack-name c4ismanaged-frontend --query "Stacks[0].Outputs" --output table

# Get website URL
aws cloudformation describe-stacks --stack-name c4ismanaged-frontend --query "Stacks[0].Outputs[?OutputKey=='WebsiteURL'].OutputValue" --output text

# List CloudFront distributions
aws cloudfront list-distributions --query "DistributionList.Items[?Aliases.Items[?contains(@, 'c4ismanaged.com')]].{ID:Id,Domain:DomainName,Aliases:Aliases.Items}" --output table
```

## 🆘 Need Help?

If you encounter issues:
1. Check CloudFormation events for errors
2. Review CloudFront and Route 53 console
3. Check this troubleshooting guide
4. AWS Support (if you have a support plan)
