"""
Lambda function to create a new task
All authenticated users can create tasks
"""
import os
import boto3
from boto3.dynamodb.conditions import Key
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
tasks_table = dynamodb.Table(os.environ['TASKS_TABLE'])
boards_table = dynamodb.Table(os.environ['BOARDS_TABLE'])


def lambda_handler(event, context):
    """
    Create a new task

    POST /boards/{boardId}/tasks
    Body: {
        "columnId": "To Do",
        "title": "Task Title",
        "description": "Task Description",
        "assignee": "user-id",  # optional
        "priority": "Medium"  # Low, Medium, High
    }
    """
    try:
        # Get boardId from path parameters
        board_id = event.get('pathParameters', {}).get('boardId')
        if not board_id:
            return create_response(400, {'error': 'boardId is required'})

        # Parse request body
        try:
            body = parse_json_body(event)
        except ValueError as e:
            return create_response(400, {'error': str(e)})

        # Validate required fields
        error = validate_required_fields(body, ['title', 'columnId'])
        if error:
            return create_response(400, {'error': error})

        # Validate priority
        priority = body.get('priority', 'Medium')
        if priority not in ['Low', 'Medium', 'High']:
            return create_response(400, {
                'error': 'priority must be Low, Medium, or High'
            })

        # Get user info
        user = get_user_from_event(event)

        # Calculate order value - get max order for this board/column
        # Query tasks in this column
        response = tasks_table.query(
            IndexName='boardId-order-index',
            KeyConditionExpression=Key('boardId').eq(board_id)
        )
        tasks = response.get('Items', [])

        # Filter tasks in the same column
        column_tasks = [t for t in tasks if t.get('columnId') == body['columnId']]
        max_order = max([t.get('order', 0) for t in column_tasks], default=0)
        new_order = max_order + 1000  # Use increments of 1000 for easy reordering

        # Create task
        task = {
            'taskId': generate_uuid(),
            'boardId': board_id,
            'columnId': body['columnId'],
            'title': body['title'],
            'description': body.get('description', ''),
            'assignee': body.get('assignee', ''),
            'priority': priority,
            'createdAt': get_timestamp(),
            'updatedAt': get_timestamp(),
            'order': new_order
        }

        # Save to DynamoDB
        tasks_table.put_item(Item=task)

        # Update parent board's timestamp
        update_board_timestamp(boards_table, board_id)

        print(f"Task created: {task['taskId']} in board {board_id} by user {user['user_id']}")

        return create_response(201, {
            'message': 'Task created successfully',
            'task': task
        })

    except ValueError as e:
        return create_response(400, {'error': str(e)})
    except Exception as e:
        print(f"Error creating task: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
