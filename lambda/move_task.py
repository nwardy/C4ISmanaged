"""
Lambda function to move a task between columns
Requires canMoveTask permission
"""
import os
import boto3
from utils import (
    create_response,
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
    Move a task to a different column or reorder within column

    PUT /tasks/{taskId}/move
    Body: {
        "columnId": "In Progress",
        "order": 2500  # optional, for positioning between tasks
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
        error = validate_required_fields(body, ['columnId'])
        if error:
            return create_response(400, {'error': error})

        # Check if task exists
        task_response = tasks_table.get_item(Key={'taskId': task_id})
        if 'Item' not in task_response:
            return create_response(404, {'error': 'Task not found'})

        task = task_response['Item']

        # Determine new order
        new_order = body.get('order')
        if new_order is None:
            # If no order specified, put at end of column
            # This would require querying other tasks in the column
            # For simplicity, we'll use current timestamp as order
            from time import time
            new_order = int(time() * 1000)

        # Update task
        response = tasks_table.update_item(
            Key={'taskId': task_id},
            UpdateExpression='SET columnId = :columnId, #ord = :order, updatedAt = :updatedAt',
            ExpressionAttributeValues={
                ':columnId': body['columnId'],
                ':order': new_order,
                ':updatedAt': get_timestamp()
            },
            ExpressionAttributeNames={
                '#ord': 'order'
            },
            ReturnValues='ALL_NEW'
        )

        updated_task = response['Attributes']

        # Update parent board's timestamp
        board_id = updated_task.get('boardId')
        if board_id:
            update_board_timestamp(boards_table, board_id)

        print(f"Task moved: {task_id} from {task.get('columnId')} to {body['columnId']}")

        return create_response(200, {
            'message': 'Task moved successfully',
            'task': updated_task
        })

    except ValueError as e:
        return create_response(400, {'error': str(e)})
    except Exception as e:
        print(f"Error moving task: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
