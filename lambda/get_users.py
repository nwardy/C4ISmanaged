"""
Lambda function to get list of all users from Cognito
All authenticated users can view user list (for task assignment)
"""
import os
import boto3
from utils import create_response

cognito = boto3.client('cognito-idp')


def lambda_handler(event, context):
    """
    Get all users from Cognito User Pool

    GET /users
    Returns list of users with id, email, and name
    """
    try:
        user_pool_id = os.environ['USER_POOL_ID']
        users = []
        pagination_token = None

        # List all users from Cognito
        while True:
            list_params = {
                'UserPoolId': user_pool_id,
                'Limit': 60
            }

            if pagination_token:
                list_params['PaginationToken'] = pagination_token

            response = cognito.list_users(**list_params)

            # Extract user information
            for user in response.get('Users', []):
                user_data = {
                    'userId': user['Username'],
                    'username': user['Username'],
                    'email': '',
                    'name': '',
                    'enabled': user.get('Enabled', True),
                    'status': user.get('UserStatus', 'UNKNOWN')
                }

                # Extract attributes
                for attr in user.get('Attributes', []):
                    if attr['Name'] == 'name':
                        user_data['name'] = attr['Value']
                    elif attr['Name'] == 'sub':
                        user_data['userId'] = attr['Value']

                # Use username as display name if name not set
                if not user_data['name']:
                    user_data['name'] = user_data['username']

                users.append(user_data)

            # Check for more pages
            pagination_token = response.get('PaginationToken')
            if not pagination_token:
                break

        # Sort users by name
        users.sort(key=lambda x: x.get('name', '').lower())

        print(f"Retrieved {len(users)} users from Cognito")

        return create_response(200, {
            'users': users,
            'count': len(users)
        })

    except Exception as e:
        print(f"Error getting users: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
