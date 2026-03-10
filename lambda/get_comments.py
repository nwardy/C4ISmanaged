"""
Lambda function to get all comments for a task
All authenticated users can view comments
"""
import os
import boto3
from boto3.dynamodb.conditions import Key
from utils import create_response

dynamodb = boto3.resource('dynamodb')
comments_table = dynamodb.Table(os.environ['COMMENTS_TABLE'])


def lambda_handler(event, context):
    """
    Get all comments for a task, sorted by creation date

    GET /tasks/{taskId}/comments
    """
    try:
        # Get taskId from path parameters
        task_id = event.get('pathParameters', {}).get('taskId')
        if not task_id:
            return create_response(400, {'error': 'taskId is required'})

        # Query comments using GSI
        response = comments_table.query(
            IndexName='taskId-createdAt-index',
            KeyConditionExpression=Key('taskId').eq(task_id),
            ScanIndexForward=True  # Sort ascending by createdAt (oldest first)
        )

        comments = response.get('Items', [])

        # Handle pagination if needed
        while 'LastEvaluatedKey' in response:
            response = comments_table.query(
                IndexName='taskId-createdAt-index',
                KeyConditionExpression=Key('taskId').eq(task_id),
                ScanIndexForward=True,
                ExclusiveStartKey=response['LastEvaluatedKey']
            )
            comments.extend(response.get('Items', []))

        print(f"Retrieved {len(comments)} comments for task {task_id}")

        return create_response(200, {
            'comments': comments,
            'count': len(comments)
        })

    except Exception as e:
        print(f"Error getting comments: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
