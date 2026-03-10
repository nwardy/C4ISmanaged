"""
Lambda function to get all boards
All authenticated users can view boards
"""
import os
import boto3
from utils import create_response

dynamodb = boto3.resource('dynamodb')
boards_table = dynamodb.Table(os.environ['BOARDS_TABLE'])


def lambda_handler(event, context):
    """
    Get all boards

    GET /boards
    Returns list of all boards
    """
    try:
        # Scan all boards
        response = boards_table.scan()
        boards = response.get('Items', [])

        # Handle pagination if needed
        while 'LastEvaluatedKey' in response:
            response = boards_table.scan(
                ExclusiveStartKey=response['LastEvaluatedKey']
            )
            boards.extend(response.get('Items', []))

        # Sort boards by creation date (newest first)
        boards.sort(key=lambda x: x.get('createdAt', ''), reverse=True)

        print(f"Retrieved {len(boards)} boards")

        return create_response(200, {
            'boards': boards,
            'count': len(boards)
        })

    except Exception as e:
        print(f"Error getting boards: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
