# Custom Domain Setup Guide

This guide will help you configure your CloudFront distribution to use your custom domain `c4ismanaged.com`.

## Prerequisites

- ✅ You have registered `c4ismanaged.com` in Route 53
- ✅ You have access to the AWS Console or AWS CLI
- ✅ Your CloudFormation stack is already deployed

## Step 1: Get Your Route 53 Hosted Zone ID

### Option A: Using AWS Console
1. Go to AWS Route 53 console: https://console.aws.amazon.com/route53/
2. Click "Hosted zones" in the left sidebar
3. Find `c4ismanaged.com` and click on it
4. Copy the **Hosted zone ID** (looks like `Z1234567890ABC`)

### Option B: Using AWS CLI
```bash
aws route53 list-hosted-zones --query "HostedZones[?Name=='c4ismanaged.com.'].Id" --output text
```

The output will look like `/hostedzone/Z1234567890ABC`. Copy the part after `/hostedzone/`.

## Step 2: Update Your CloudFormation Stack

### Important Notes:
- ⚠️ The ACM certificate **must be created in us-east-1** region for CloudFront
- ⚠️ Certificate validation can take 5-30 minutes
- ⚠️ DNS changes can take up to 48 hours to propagate globally (usually much faster)

### Deployment Command

Replace `YOUR_HOSTED_ZONE_ID` with the ID you got from Step 1:

```bash
cd /Users/natewardy/Desktop/projects/C4ISmanaged

# Set your parameters
STACK_NAME="jira-clone-master"
HOSTED_ZONE_ID="YOUR_HOSTED_ZONE_ID"  # Replace with actual ID
DOMAIN_NAME="c4ismanaged.com"

# Update the stack (if using master.yaml)
aws cloudformation update-stack \
  --stack-name $STACK_NAME \
  --template-body file://cloudformation/master.yaml \
  --parameters \
    ParameterKey=ProjectName,ParameterValue=jira-clone \
    ParameterKey=DomainName,ParameterValue=$DOMAIN_NAME \
    ParameterKey=HostedZoneId,ParameterValue=$HOSTED_ZONE_ID \
    ParameterKey=Environment,ParameterValue=dev \
  --capabilities CAPABILITY_IAM

# OR update just the S3/CloudFront stack
aws cloudformation update-stack \
  --stack-name jira-clone-s3-cloudfront \
  --template-body file://cloudformation/s3-cloudfront.yaml \
  --parameters \
    ParameterKey=ProjectName,ParameterValue=jira-clone \
    ParameterKey=DomainName,ParameterValue=$DOMAIN_NAME \
    ParameterKey=HostedZoneId,ParameterValue=$HOSTED_ZONE_ID \
    ParameterKey=UseCustomDomain,ParameterValue=true
```

## Step 3: Monitor Stack Update

```bash
# Watch the stack update progress
aws cloudformation describe-stack-events \
  --stack-name $STACK_NAME \
  --max-items 20 \
  --query 'StackEvents[].[Timestamp,ResourceStatus,ResourceType,LogicalResourceId]' \
  --output table
```

## Step 4: Verify DNS Configuration

After the stack update completes:

```bash
# Check that DNS records were created
aws route53 list-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE_ID \
  --query "ResourceRecordSets[?Name=='c4ismanaged.com.' || Name=='www.c4ismanaged.com.']"

# Test DNS resolution (may take a few minutes)
dig c4ismanaged.com
dig www.c4ismanaged.com
```

## Step 5: Verify SSL Certificate

The ACM certificate will be automatically validated via DNS. Check status:

```bash
# Get certificate ARN from CloudFormation outputs
CERT_ARN=$(aws cloudformation describe-stacks \
  --stack-name jira-clone-s3-cloudfront \
  --query "Stacks[0].Outputs[?OutputKey=='CertificateArn'].OutputValue" \
  --output text)

# Check certificate status
aws acm describe-certificate \
  --certificate-arn $CERT_ARN \
  --region us-east-1 \
  --query "Certificate.Status"
```

Status should be `ISSUED`. If it's `PENDING_VALIDATION`, wait a few minutes and check again.

## Step 6: Update Frontend Configuration

Update your frontend to use the custom domain in API calls if needed.

## Step 7: Test Your Website

After DNS propagates (usually 5-15 minutes):

```bash
# Test HTTP redirect to HTTPS
curl -I http://c4ismanaged.com

# Test HTTPS (should return 200)
curl -I https://c4ismanaged.com

# Test www subdomain
curl -I https://www.c4ismanaged.com
```

Visit in browser:
- https://c4ismanaged.com
- https://www.c4ismanaged.com

## Troubleshooting

### Certificate stuck in PENDING_VALIDATION
- Check that the DNS records were created in Route 53
- Wait up to 30 minutes for validation
- Verify the hosted zone ID is correct

### DNS not resolving
- Wait longer (DNS propagation can take time)
- Clear your local DNS cache: `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder` (macOS)
- Check Route 53 records are pointing to the correct CloudFront distribution

### CloudFront returns 403 Forbidden
- Check that S3 bucket has the correct files deployed
- Verify CloudFront cache behavior settings
- Try invalidating CloudFront cache: `aws cloudfront create-invalidation --distribution-id YOUR_DIST_ID --paths "/*"`

### SSL Certificate Error in Browser
- Ensure certificate status is `ISSUED` in ACM
- Wait a few more minutes for CloudFront to pick up the certificate
- Check that the domain name in the certificate matches your domain

## Rollback (If Needed)

To remove the custom domain and go back to CloudFront default:

```bash
aws cloudformation update-stack \
  --stack-name $STACK_NAME \
  --template-body file://cloudformation/master.yaml \
  --parameters \
    ParameterKey=ProjectName,ParameterValue=jira-clone \
    ParameterKey=DomainName,ParameterValue="" \
    ParameterKey=HostedZoneId,ParameterValue="" \
    ParameterKey=Environment,ParameterValue=dev \
  --capabilities CAPABILITY_IAM
```

## What Was Added

### CloudFormation Changes:
1. **ACM Certificate**: Automatically created and validated via DNS
2. **CloudFront Aliases**: Added `c4ismanaged.com` and `www.c4ismanaged.com`
3. **Route 53 Records**: A records for apex and www subdomain pointing to CloudFront
4. **SSL/TLS**: Enabled with modern TLS 1.2+ configuration
5. **SNI Support**: Uses Server Name Indication (no extra cost)

### Benefits:
- ✅ Professional custom domain
- ✅ Free SSL/TLS certificate (auto-renewed by AWS)
- ✅ Both apex and www work
- ✅ Automatic HTTPS redirect
- ✅ Modern security with TLS 1.2+
