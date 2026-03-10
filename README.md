# Jira Clone - Serverless Task Management Application

A simplified Jira-like task management application built with AWS serverless services. Features a Kanban board interface with drag-and-drop task management, role-based permissions, and real-time collaboration.

## Architecture

- **Frontend**: Vanilla JavaScript (ES6 modules) with HTML/CSS
- **Authentication**: AWS Cognito User Pools with custom attributes
- **API**: AWS API Gateway (REST API) with Cognito authorizer
- **Backend**: Python 3.11 Lambda functions
- **Database**: DynamoDB with GSI for efficient queries
- **Hosting**: S3 + CloudFront for static site delivery
- **Infrastructure**: CloudFormation (Infrastructure as Code)

## Features

- 🎯 **Kanban Board**: Visual task management with 5 columns (Backlog, To Do, In Progress, In Review, Done)
- 🔐 **Role-Based Permissions**: Admin and task mover roles with custom Cognito attributes
- 🖱️ **Drag & Drop**: Move tasks between columns (permission-based)
- 💬 **Comments**: Add comments to tasks for collaboration
- 👥 **User Management**: Assign tasks to team members
- 🎨 **Priority Levels**: Low, Medium, High priority for tasks
- 📱 **Responsive Design**: Works on desktop, tablet, and mobile

## Project Structure

```
.
├── cloudformation/          # Infrastructure as Code
│   ├── master.yaml         # Orchestrates all nested stacks
│   ├── cognito.yaml        # User Pool with custom attributes
│   ├── dynamodb.yaml       # Database tables with GSIs
│   ├── lambda.yaml         # Lambda functions and IAM roles
│   ├── api-gateway.yaml    # REST API with Cognito authorizer
│   └── s3-cloudfront.yaml  # Static site hosting
│
├── lambda/                  # Backend logic
│   ├── utils.py            # Shared utilities
│   ├── requirements.txt    # Python dependencies
│   ├── create_board.py     # Board management
│   ├── get_boards.py
│   ├── get_board.py
│   ├── delete_board.py
│   ├── create_task.py      # Task management
│   ├── update_task.py
│   ├── move_task.py
│   ├── delete_task.py
│   ├── create_comment.py   # Comment management
│   ├── get_comments.py
│   └── get_users.py        # User management
│
└── frontend/               # Frontend application
    ├── pages/
    │   ├── index.html      # Board list / Login
    │   └── board.html      # Kanban board view
    ├── styles/
    │   ├── main.css        # Global styles
    │   ├── components.css  # Reusable components
    │   ├── board.css       # Board-specific styles
    │   └── auth.css        # Authentication styles
    ├── scripts/
    │   ├── app.js          # Main application logic
    │   ├── auth/           # Authentication modules
    │   ├── api/            # API client modules
    │   ├── components/     # UI components
    │   └── utils/          # Helper utilities
    └── assets/
        └── images/
```

## Prerequisites

- **AWS Account** with appropriate permissions
- **AWS CLI** v2 configured with credentials
- **Python 3.11** or later
- **S3 Bucket** for Lambda deployment packages (create before deployment)
- **S3 Bucket** for CloudFormation templates (optional, for remote deployment)

## Deployment Instructions

### Step 1: Prepare Lambda Deployment Packages

1. Create a deployment bucket for Lambda code:

```bash
# Replace with your desired bucket name
export LAMBDA_BUCKET="jira-clone-lambda-code-${AWS_ACCOUNT_ID}"
aws s3 mb s3://${LAMBDA_BUCKET}
```

2. Package Lambda functions:

```bash
cd lambda

# Create deployment packages for each function
for func in create_board get_boards get_board delete_board create_task update_task move_task delete_task create_comment get_comments get_users; do
  zip ${func}.zip ${func}.py utils.py
done

# Create utils layer
mkdir -p python
cp utils.py python/
zip -r utils-layer.zip python/
rm -rf python

# Upload to S3
aws s3 cp . s3://${LAMBDA_BUCKET}/lambda/ --recursive --exclude "*" --include "*.zip"

cd ..
```

### Step 2: Deploy CloudFormation Stack

You can deploy the master stack which will create all nested stacks:

```bash
# Set variables
export PROJECT_NAME="jira-clone"
export LAMBDA_BUCKET="your-lambda-bucket-name"
export AWS_REGION="us-east-1"

# Deploy the master stack
aws cloudformation create-stack \
  --stack-name ${PROJECT_NAME}-master \
  --template-body file://cloudformation/master.yaml \
  --parameters \
    ParameterKey=ProjectName,ParameterValue=${PROJECT_NAME} \
    ParameterKey=LambdaCodeBucket,ParameterValue=${LAMBDA_BUCKET} \
    ParameterKey=Environment,ParameterValue=dev \
  --capabilities CAPABILITY_NAMED_IAM \
  --region ${AWS_REGION}

# Wait for stack creation to complete
aws cloudformation wait stack-create-complete \
  --stack-name ${PROJECT_NAME}-master \
  --region ${AWS_REGION}
```

**Note**: Stack creation takes approximately 10-15 minutes.

### Step 3: Get Stack Outputs

Once the stack is created, retrieve the important outputs:

```bash
# Get all outputs
aws cloudformation describe-stacks \
  --stack-name ${PROJECT_NAME}-master \
  --query 'Stacks[0].Outputs' \
  --region ${AWS_REGION}

# Save specific outputs as environment variables
export USER_POOL_ID=$(aws cloudformation describe-stacks \
  --stack-name ${PROJECT_NAME}-master \
  --query 'Stacks[0].Outputs[?OutputKey==`UserPoolId`].OutputValue' \
  --output text \
  --region ${AWS_REGION})

export USER_POOL_CLIENT_ID=$(aws cloudformation describe-stacks \
  --stack-name ${PROJECT_NAME}-master \
  --query 'Stacks[0].Outputs[?OutputKey==`UserPoolClientId`].OutputValue' \
  --output text \
  --region ${AWS_REGION})

export API_URL=$(aws cloudformation describe-stacks \
  --stack-name ${PROJECT_NAME}-master \
  --query 'Stacks[0].Outputs[?OutputKey==`RestApiUrl`].OutputValue' \
  --output text \
  --region ${AWS_REGION})

export FRONTEND_BUCKET=$(aws cloudformation describe-stacks \
  --stack-name ${PROJECT_NAME}-master \
  --query 'Stacks[0].Outputs[?OutputKey==`FrontendBucketName`].OutputValue' \
  --output text \
  --region ${AWS_REGION})

export CLOUDFRONT_URL=$(aws cloudformation describe-stacks \
  --stack-name ${PROJECT_NAME}-master \
  --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontURL`].OutputValue' \
  --output text \
  --region ${AWS_REGION})
```

### Step 4: Update Frontend Configuration

Update the configuration in the HTML files with your CloudFormation outputs:

```bash
cd frontend

# Update index.html
sed -i.bak "s|YOUR_USER_POOL_ID|${USER_POOL_ID}|g" pages/index.html
sed -i.bak "s|YOUR_CLIENT_ID|${USER_POOL_CLIENT_ID}|g" pages/index.html
sed -i.bak "s|YOUR_API_URL|${API_URL}|g" pages/index.html

# Update board.html
sed -i.bak "s|YOUR_USER_POOL_ID|${USER_POOL_ID}|g" pages/board.html
sed -i.bak "s|YOUR_CLIENT_ID|${USER_POOL_CLIENT_ID}|g" pages/board.html
sed -i.bak "s|YOUR_API_URL|${API_URL}|g" pages/board.html

# Remove backup files
rm pages/*.bak

cd ..
```

Alternatively, create a `config.json` file:

```bash
cat > frontend/config.json << EOF
{
  "region": "${AWS_REGION}",
  "userPoolId": "${USER_POOL_ID}",
  "clientId": "${USER_POOL_CLIENT_ID}",
  "apiUrl": "${API_URL}"
}
EOF
```

### Step 5: Deploy Frontend to S3

Upload the frontend to the S3 bucket:

```bash
aws s3 sync frontend/ s3://${FRONTEND_BUCKET}/ \
  --delete \
  --region ${AWS_REGION}

# Invalidate CloudFront cache
DISTRIBUTION_ID=$(aws cloudformation describe-stacks \
  --stack-name ${PROJECT_NAME}-master \
  --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontDistributionId`].OutputValue' \
  --output text \
  --region ${AWS_REGION})

aws cloudfront create-invalidation \
  --distribution-id ${DISTRIBUTION_ID} \
  --paths "/*"
```

### Step 6: Create Cognito Users

Create users with appropriate permissions:

#### Create an Admin User

```bash
# Create admin user
aws cognito-idp admin-create-user \
  --user-pool-id ${USER_POOL_ID} \
  --username admin@example.com \
  --user-attributes \
    Name=email,Value=admin@example.com \
    Name=name,Value="Admin User" \
    Name=custom:isAdmin,Value=true \
    Name=custom:canMoveTask,Value=true \
  --temporary-password "TempPass123!" \
  --message-action SUPPRESS \
  --region ${AWS_REGION}

# Set permanent password
aws cognito-idp admin-set-user-password \
  --user-pool-id ${USER_POOL_ID} \
  --username admin@example.com \
  --password "YourSecurePassword123!" \
  --permanent \
  --region ${AWS_REGION}
```

#### Create a Regular User (Can Move Tasks)

```bash
aws cognito-idp admin-create-user \
  --user-pool-id ${USER_POOL_ID} \
  --username user@example.com \
  --user-attributes \
    Name=email,Value=user@example.com \
    Name=name,Value="Regular User" \
    Name=custom:isAdmin,Value=false \
    Name=custom:canMoveTask,Value=true \
  --temporary-password "TempPass123!" \
  --message-action SUPPRESS \
  --region ${AWS_REGION}

aws cognito-idp admin-set-user-password \
  --user-pool-id ${USER_POOL_ID} \
  --username user@example.com \
  --password "UserPassword123!" \
  --permanent \
  --region ${AWS_REGION}
```

#### Create a Restricted User (View Only)

```bash
aws cognito-idp admin-create-user \
  --user-pool-id ${USER_POOL_ID} \
  --username viewer@example.com \
  --user-attributes \
    Name=email,Value=viewer@example.com \
    Name=name,Value="Viewer User" \
    Name=custom:isAdmin,Value=false \
    Name=custom:canMoveTask,Value=false \
  --temporary-password "TempPass123!" \
  --message-action SUPPRESS \
  --region ${AWS_REGION}

aws cognito-idp admin-set-user-password \
  --user-pool-id ${USER_POOL_ID} \
  --username viewer@example.com \
  --password "ViewerPassword123!" \
  --permanent \
  --region ${AWS_REGION}
```

### Step 7: Access the Application

Open your browser and navigate to the CloudFront URL:

```bash
echo "Application URL: ${CLOUDFRONT_URL}/pages/index.html"
```

Login with one of the created users and start using the application!

## User Permissions

### Custom Attributes

- **`custom:isAdmin`**: Allows creating and deleting boards
  - Admin users can create new boards
  - Admin users can delete boards

- **`custom:canMoveTask`**: Allows moving tasks between columns
  - Users with this permission can drag and drop tasks
  - Users without this permission have read-only access to task positions

### Default Permissions (All Users)

- View all boards
- View all tasks
- Create tasks
- Update task details (title, description, assignee, priority)
- Add comments to tasks
- Delete tasks

## API Endpoints

All endpoints require a valid Cognito JWT token in the `Authorization` header.

### Boards

- `POST /boards` - Create board (admin only)
- `GET /boards` - List all boards
- `GET /boards/{boardId}` - Get board with tasks
- `DELETE /boards/{boardId}` - Delete board (admin only)

### Tasks

- `POST /boards/{boardId}/tasks` - Create task
- `PUT /tasks/{taskId}` - Update task details
- `PUT /tasks/{taskId}/move` - Move task (requires permission)
- `DELETE /tasks/{taskId}` - Delete task

### Comments

- `POST /tasks/{taskId}/comments` - Create comment
- `GET /tasks/{taskId}/comments` - Get task comments

### Users

- `GET /users` - List all users (for task assignment)

## Testing

### Test API Endpoints

You can test the API using curl or Postman. First, get a JWT token:

```bash
# Get ID token using AWS CLI
TOKEN=$(aws cognito-idp admin-initiate-auth \
  --user-pool-id ${USER_POOL_ID} \
  --client-id ${USER_POOL_CLIENT_ID} \
  --auth-flow ADMIN_NO_SRP_AUTH \
  --auth-parameters USERNAME=admin@example.com,PASSWORD=YourSecurePassword123! \
  --query 'AuthenticationResult.IdToken' \
  --output text \
  --region ${AWS_REGION})

# Test getting boards
curl -X GET ${API_URL}/boards \
  -H "Authorization: Bearer ${TOKEN}"

# Test creating a board
curl -X POST ${API_URL}/boards \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"name":"My First Board","description":"Test board"}'
```

## Updating the Application

### Update Lambda Functions

```bash
cd lambda

# Update and repackage a function
zip update_task.zip update_task.py utils.py

# Upload to S3
aws s3 cp update_task.zip s3://${LAMBDA_BUCKET}/lambda/

# Update Lambda function
aws lambda update-function-code \
  --function-name ${PROJECT_NAME}-update-task \
  --s3-bucket ${LAMBDA_BUCKET} \
  --s3-key lambda/update_task.zip \
  --region ${AWS_REGION}

cd ..
```

### Update Frontend

```bash
# Sync changes to S3
aws s3 sync frontend/ s3://${FRONTEND_BUCKET}/ \
  --delete \
  --region ${AWS_REGION}

# Invalidate CloudFront cache
aws cloudfront create-invalidation \
  --distribution-id ${DISTRIBUTION_ID} \
  --paths "/*"
```

## Monitoring and Logs

### View Lambda Logs

```bash
# View logs for a specific function
aws logs tail /aws/lambda/${PROJECT_NAME}-get-boards \
  --follow \
  --region ${AWS_REGION}
```

### View API Gateway Logs

API Gateway logs are enabled by default in the CloudFormation template. View them in CloudWatch Logs:

```bash
aws logs tail ${PROJECT_NAME}-api-gateway \
  --follow \
  --region ${AWS_REGION}
```

## Troubleshooting

### Frontend shows "Network Error"

- Check that the API URL in the frontend config matches the deployed API Gateway URL
- Verify CORS is enabled on API Gateway (it should be set in the CloudFormation template)
- Check browser console for specific error messages

### "403 Forbidden" on API calls

- Verify the JWT token is valid and not expired
- Check that the Cognito authorizer is properly configured
- Ensure the user has the required custom attributes for protected operations

### Drag and drop not working

- Verify the user has `custom:canMoveTask=true` attribute
- Check browser console for JavaScript errors
- Ensure the Lambda function has permission to update DynamoDB

### CloudFormation stack creation fails

- Check the AWS CloudFormation events in the console for specific error messages
- Verify the Lambda code bucket exists and is accessible
- Ensure you have sufficient IAM permissions

## Cleanup / Teardown

To delete all resources and avoid ongoing charges:

```bash
# Empty the S3 buckets first (CloudFormation can't delete non-empty buckets)
aws s3 rm s3://${FRONTEND_BUCKET} --recursive --region ${AWS_REGION}
aws s3 rm s3://${LAMBDA_BUCKET} --recursive --region ${AWS_REGION}

# Delete the CloudFormation stack
aws cloudformation delete-stack \
  --stack-name ${PROJECT_NAME}-master \
  --region ${AWS_REGION}

# Wait for deletion to complete
aws cloudformation wait stack-delete-complete \
  --stack-name ${PROJECT_NAME}-master \
  --region ${AWS_REGION}

# Delete the S3 buckets
aws s3 rb s3://${FRONTEND_BUCKET} --region ${AWS_REGION}
aws s3 rb s3://${LAMBDA_BUCKET} --region ${AWS_REGION}
```

**Note**: This will permanently delete all data including boards, tasks, and comments.

## Security Considerations

- All API endpoints are protected by Cognito authentication
- Permission checks are performed in Lambda functions (backend) not just frontend
- JWT tokens are stored in localStorage (consider using httpOnly cookies for production)
- HTTPS is enforced via CloudFront
- IAM roles follow least privilege principle
- DynamoDB tables have encryption at rest enabled
- Input validation is performed on all Lambda functions

## Cost Estimation

With AWS Free Tier, most services will be free for the first year. After that, for moderate usage (10 users, 100 tasks):

- **Lambda**: ~$1-2/month
- **API Gateway**: ~$3-4/month
- **DynamoDB**: ~$1-2/month (on-demand pricing)
- **Cognito**: Free for up to 50,000 MAUs
- **S3**: <$1/month
- **CloudFront**: ~$1-2/month

**Estimated Total**: $7-12/month

## Future Enhancements

- Real-time updates using WebSockets or AppSync
- Task attachments stored in S3
- Email notifications via SES
- Task search and filtering
- Sprint planning features
- Time tracking
- Custom workflows
- Audit logs
- Data export functionality
- Mobile app with React Native

## License

This is a sample project for educational purposes. Feel free to modify and use as needed.

## Support

For issues or questions:
1. Check the Troubleshooting section above
2. Review CloudWatch Logs for error details
3. Check AWS CloudFormation events for deployment issues

---

**Built with ❤️ using AWS Serverless Services**
