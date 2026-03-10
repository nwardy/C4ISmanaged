#!/bin/bash

###############################################################################
# Custom Domain Deployment Script
# This script updates your CloudFormation stack to use c4ismanaged.com
###############################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
DOMAIN_NAME="c4ismanaged.com"
PROJECT_NAME="jira-clone"
STACK_NAME="${PROJECT_NAME}-master"
CLOUDFRONT_STACK_NAME="${PROJECT_NAME}-s3-cloudfront"
REGION="us-east-1"

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Custom Domain Deployment for C4ISManaged${NC}"
echo -e "${BLUE}========================================${NC}\n"

# Step 1: Get Hosted Zone ID
echo -e "${YELLOW}Step 1: Looking up Route 53 Hosted Zone...${NC}"
HOSTED_ZONE_ID=$(aws route53 list-hosted-zones \
  --query "HostedZones[?Name=='${DOMAIN_NAME}.'].Id" \
  --output text | cut -d'/' -f3)

if [ -z "$HOSTED_ZONE_ID" ]; then
  echo -e "${RED}ERROR: Hosted zone for ${DOMAIN_NAME} not found!${NC}"
  echo -e "${YELLOW}Please create a hosted zone in Route 53 first.${NC}"
  exit 1
fi

echo -e "${GREEN}✓ Found Hosted Zone ID: ${HOSTED_ZONE_ID}${NC}\n"

# Step 2: Check if stack exists
echo -e "${YELLOW}Step 2: Checking existing stack...${NC}"
if aws cloudformation describe-stacks --stack-name "$STACK_NAME" &>/dev/null; then
  STACK_EXISTS=true
  echo -e "${GREEN}✓ Stack ${STACK_NAME} exists${NC}\n"
else
  STACK_EXISTS=false
  echo -e "${YELLOW}⚠ Stack ${STACK_NAME} not found. Will update nested stack instead.${NC}\n"
fi

# Step 3: Update stack
echo -e "${YELLOW}Step 3: Updating CloudFormation stack...${NC}"
echo -e "${BLUE}This will:${NC}"
echo -e "  • Create ACM SSL certificate in us-east-1"
echo -e "  • Add ${DOMAIN_NAME} and www.${DOMAIN_NAME} as CloudFront aliases"
echo -e "  • Create Route 53 DNS records pointing to CloudFront"
echo -e ""
echo -e "${YELLOW}Certificate validation may take 5-30 minutes.${NC}"
echo -e "${YELLOW}Press Enter to continue or Ctrl+C to cancel...${NC}"
read

# Determine which stack to update
if [ "$STACK_EXISTS" = true ]; then
  # Update master stack
  echo -e "${BLUE}Updating master stack...${NC}"
  aws cloudformation update-stack \
    --stack-name "$STACK_NAME" \
    --template-body file://cloudformation/master.yaml \
    --parameters \
      ParameterKey=ProjectName,ParameterValue="$PROJECT_NAME" \
      ParameterKey=DomainName,ParameterValue="$DOMAIN_NAME" \
      ParameterKey=HostedZoneId,ParameterValue="$HOSTED_ZONE_ID" \
      ParameterKey=Environment,ParameterValue=dev \
    --capabilities CAPABILITY_IAM

  MONITORING_STACK="$STACK_NAME"
else
  # Update CloudFront stack directly
  echo -e "${BLUE}Updating S3/CloudFront stack...${NC}"
  aws cloudformation update-stack \
    --stack-name "$CLOUDFRONT_STACK_NAME" \
    --template-body file://cloudformation/s3-cloudfront.yaml \
    --parameters \
      ParameterKey=ProjectName,ParameterValue="$PROJECT_NAME" \
      ParameterKey=DomainName,ParameterValue="$DOMAIN_NAME" \
      ParameterKey=HostedZoneId,ParameterValue="$HOSTED_ZONE_ID" \
      ParameterKey=UseCustomDomain,ParameterValue=true

  MONITORING_STACK="$CLOUDFRONT_STACK_NAME"
fi

echo -e "${GREEN}✓ Stack update initiated${NC}\n"

# Step 4: Monitor stack update
echo -e "${YELLOW}Step 4: Monitoring stack update...${NC}"
echo -e "${BLUE}Waiting for stack update to complete (this may take 10-30 minutes)...${NC}\n"

aws cloudformation wait stack-update-complete --stack-name "$MONITORING_STACK" &
WAIT_PID=$!

# Show progress
while kill -0 $WAIT_PID 2>/dev/null; do
  STATUS=$(aws cloudformation describe-stacks \
    --stack-name "$MONITORING_STACK" \
    --query 'Stacks[0].StackStatus' \
    --output text)
  echo -ne "${BLUE}Status: ${STATUS}${NC}\r"
  sleep 10
done

wait $WAIT_PID
WAIT_EXIT_CODE=$?

if [ $WAIT_EXIT_CODE -eq 0 ]; then
  echo -e "${GREEN}✓ Stack update completed successfully!${NC}\n"
else
  echo -e "${RED}✗ Stack update failed or was cancelled${NC}"
  echo -e "${YELLOW}Check the CloudFormation console for details.${NC}"
  exit 1
fi

# Step 5: Get certificate status
echo -e "${YELLOW}Step 5: Checking SSL certificate status...${NC}"
CERT_ARN=$(aws cloudformation describe-stacks \
  --stack-name "$CLOUDFRONT_STACK_NAME" \
  --query "Stacks[0].Outputs[?OutputKey=='CertificateArn'].OutputValue" \
  --output text)

if [ -n "$CERT_ARN" ]; then
  CERT_STATUS=$(aws acm describe-certificate \
    --certificate-arn "$CERT_ARN" \
    --region us-east-1 \
    --query "Certificate.Status" \
    --output text)

  echo -e "${GREEN}✓ Certificate Status: ${CERT_STATUS}${NC}"

  if [ "$CERT_STATUS" != "ISSUED" ]; then
    echo -e "${YELLOW}⚠ Certificate is still being validated. This is normal.${NC}"
    echo -e "${YELLOW}  It can take up to 30 minutes for DNS validation to complete.${NC}"
  fi
else
  echo -e "${YELLOW}⚠ Certificate ARN not found in stack outputs${NC}"
fi

echo ""

# Step 6: Display outputs
echo -e "${YELLOW}Step 6: Getting stack outputs...${NC}"
WEBSITE_URL=$(aws cloudformation describe-stacks \
  --stack-name "$CLOUDFRONT_STACK_NAME" \
  --query "Stacks[0].Outputs[?OutputKey=='WebsiteURL'].OutputValue" \
  --output text)

CLOUDFRONT_DIST_ID=$(aws cloudformation describe-stacks \
  --stack-name "$CLOUDFRONT_STACK_NAME" \
  --query "Stacks[0].Outputs[?OutputKey=='CloudFrontDistributionId'].OutputValue" \
  --output text)

echo -e "${GREEN}✓ Deployment Complete!${NC}\n"

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Deployment Summary${NC}"
echo -e "${BLUE}========================================${NC}"
echo -e "Domain Name:         ${GREEN}${DOMAIN_NAME}${NC}"
echo -e "Website URL:         ${GREEN}${WEBSITE_URL}${NC}"
echo -e "Hosted Zone ID:      ${GREEN}${HOSTED_ZONE_ID}${NC}"
echo -e "CloudFront Dist ID:  ${GREEN}${CLOUDFRONT_DIST_ID}${NC}"
echo -e "${BLUE}========================================${NC}\n"

# Step 7: Verify DNS
echo -e "${YELLOW}Step 7: Verifying DNS records...${NC}"
sleep 5  # Wait a moment for DNS to propagate

DNS_RECORDS=$(aws route53 list-resource-record-sets \
  --hosted-zone-id "$HOSTED_ZONE_ID" \
  --query "ResourceRecordSets[?Name=='${DOMAIN_NAME}.' || Name=='www.${DOMAIN_NAME}.']" \
  --output table)

echo "$DNS_RECORDS"
echo ""

# Final instructions
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Next Steps${NC}"
echo -e "${BLUE}========================================${NC}"
echo -e "1. ${YELLOW}Wait for certificate validation${NC} (5-30 minutes)"
echo -e "   Check status: ${BLUE}aws acm describe-certificate --certificate-arn ${CERT_ARN} --region us-east-1${NC}"
echo -e ""
echo -e "2. ${YELLOW}Wait for DNS propagation${NC} (5-15 minutes)"
echo -e "   Test: ${BLUE}dig ${DOMAIN_NAME}${NC}"
echo -e ""
echo -e "3. ${YELLOW}Test your website:${NC}"
echo -e "   ${GREEN}https://${DOMAIN_NAME}${NC}"
echo -e "   ${GREEN}https://www.${DOMAIN_NAME}${NC}"
echo -e ""
echo -e "4. ${YELLOW}Deploy your frontend:${NC}"
echo -e "   ${BLUE}aws s3 sync ./frontend s3://\$(aws cloudformation describe-stacks --stack-name ${CLOUDFRONT_STACK_NAME} --query 'Stacks[0].Outputs[?OutputKey==\`FrontendBucketName\`].OutputValue' --output text)/ --delete${NC}"
echo -e ""
echo -e "5. ${YELLOW}Invalidate CloudFront cache:${NC}"
echo -e "   ${BLUE}aws cloudfront create-invalidation --distribution-id ${CLOUDFRONT_DIST_ID} --paths '/*'${NC}"
echo -e ""
echo -e "${GREEN}🎉 Your custom domain setup is complete!${NC}"
echo -e ""
