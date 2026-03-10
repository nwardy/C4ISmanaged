"""
Lambda function to update task details
All authenticated users can update tasks
"""
import os
import boto3
from utils import (
    create_response,
    get_timestamp,
    parse_json_body,
    update_board_timestamp
)

dynamodb = boto3.resource('dynamodb')
tasks_table = dynamodb.Table(os.environ['TASKS_TABLE'])
boards_table = dynamodb.Table(os.environ['BOARDS_TABLE'])


def lambda_handler(event, context):
    """
    Update task details (not for moving between columns)

    PUT /tasks/{taskId}
    Body: {
        "title": "Updated Title",  # optional
        "description": "Updated Description",  # optional
        "assignee": "user-id",  # optional
        "priority": "High"  # optional: Low, Medium, High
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

        # Check if task exists
        task_response = tasks_table.get_item(Key={'taskId': task_id})
        if 'Item' not in task_response:
            return create_response(404, {'error': 'Task not found'})

        # Build update expression
        update_expr = "SET updatedAt = :updatedAt"
        expr_values = {':updatedAt': get_timestamp()}
        expr_names = {}

        if 'title' in body:
            update_expr += ", title = :title"
            expr_values[':title'] = body['title']

        if 'description' in body:
            update_expr += ", #desc = :description"
            expr_values[':description'] = body['description']
            expr_names['#desc'] = 'description'

        if 'assignee' in body:
            update_expr += ", assignee = :assignee"
            expr_values[':assignee'] = body['assignee']

        if 'priority' in body:
            priority = body['priority']
            if priority not in ['Low', 'Medium', 'High']:
                return create_response(400, {
                    'error': 'priority must be Low, Medium, or High'
                })
            update_expr += ", priority = :priority"
            expr_values[':priority'] = priority

        # Update the task
        update_params = {
            'Key': {'taskId': task_id},
            'UpdateExpression': update_expr,
            'ExpressionAttributeValues': expr_values,
            'ReturnValues': 'ALL_NEW'
        }

        if expr_names:
            update_params['ExpressionAttributeNames'] = expr_names

        response = tasks_table.update_item(**update_params)
        updated_task = response['Attributes']

        # Update parent board's timestamp
        board_id = updated_task.get('boardId')
        if board_id:
            update_board_timestamp(boards_table, board_id)

        print(f"Task updated: {task_id}")

        return create_response(200, {
            'message': 'Task updated successfully',
            'task': updated_task
        })

    except ValueError as e:
        return create_response(400, {'error': str(e)})
    except Exception as e:
        print(f"Error updating task: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
