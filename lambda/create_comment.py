"""
Lambda function to create a comment on a task
All authenticated users can create comments
"""
import os
import boto3
from utils import (
    create_response,
    get_user_from_event,
    generate_uuid,
    get_timestamp,
    parse_json_body,
    validate_required_fields,
    update_board_timestamp
)

dynamodb = boto3.resource('dynamodb')
comments_table = dynamodb.Table(os.environ['COMMENTS_TABLE'])
tasks_table = dynamodb.Table(os.environ['TASKS_TABLE'])
boards_table = dynamodb.Table(os.environ['BOARDS_TABLE'])


def lambda_handler(event, context):
    """
    Create a comment on a task

    POST /tasks/{taskId}/comments
    Body: {
        "text": "Comment text"
    }
    """
    try:
        # Get taskId from path parameters
        task_id = event.get('pathParameters', {}).get('taskId')
        if not task_id:
            return create_response(400, {'error': 'taskId is required'})

        # Parse request body
        try:
            body = parse_json_body(event)
        except ValueError as e:
            return create_response(400, {'error': str(e)})

        # Validate required fields
        error = validate_required_fields(body, ['text'])
        if error:
            return create_response(400, {'error': error})

        # Get user info from Cognito claims
        user = get_user_from_event(event)

        # Create comment
        comment = {
            'commentId': generate_uuid(),
            'taskId': task_id,
            'userId': user['user_id'],
            'userName': user['name'],
            'text': body['text'],
            'createdAt': get_timestamp()
        }

        # Save to DynamoDB
        comments_table.put_item(Item=comment)

        # Get task to find board ID and update board timestamp
        task_response = tasks_table.get_item(Key={'taskId': task_id})
        if 'Item' in task_response:
            board_id = task_response['Item'].get('boardId')
            if board_id:
                update_board_timestamp(boards_table, board_id)

        print(f"Comment created: {comment['commentId']} on task {task_id} by {user['name']}")

        return create_response(201, {
            'message': 'Comment created successfully',
            'comment': comment
        })

    except ValueError as e:
        return create_response(400, {'error': str(e)})
    except Exception as e:
        print(f"Error creating comment: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
