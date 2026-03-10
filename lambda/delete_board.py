"""
Lambda function to delete a board and all associated tasks
Admin permission required
"""
import os
import boto3
from boto3.dynamodb.conditions import Key
from utils import create_response, check_permission

dynamodb = boto3.resource('dynamodb')
boards_table = dynamodb.Table(os.environ['BOARDS_TABLE'])
tasks_table = dynamodb.Table(os.environ['TASKS_TABLE'])
comments_table = dynamodb.Table(os.environ['COMMENTS_TABLE'])


def lambda_handler(event, context):
    """
    Delete a board and all associated tasks and comments

    DELETE /boards/{boardId}
    """
    try:
        # Check if user is admin
        if not check_permission(event, 'isAdmin'):
            return create_response(403, {
                'error': 'Forbidden: Only admins can delete boards'
            })

        # Get boardId from path parameters
        board_id = event.get('pathParameters', {}).get('boardId')
        if not board_id:
            return create_response(400, {'error': 'boardId is required'})

        # Check if board exists
        board_response = boards_table.get_item(Key={'boardId': board_id})
        if 'Item' not in board_response:
            return create_response(404, {'error': 'Board not found'})

        # Get all tasks for this board
        tasks_response = tasks_table.query(
            IndexName='boardId-order-index',
            KeyConditionExpression=Key('boardId').eq(board_id)
        )
        tasks = tasks_response.get('Items', [])

        # Handle pagination if needed
        while 'LastEvaluatedKey' in tasks_response:
            tasks_response = tasks_table.query(
                IndexName='boardId-order-index',
                KeyConditionExpression=Key('boardId').eq(board_id),
                ExclusiveStartKey=tasks_response['LastEvaluatedKey']
            )
            tasks.extend(tasks_response.get('Items', []))

        # Delete all comments for each task
        for task in tasks:
            task_id = task['taskId']

            # Get comments for this task
            comments_response = comments_table.query(
                IndexName='taskId-createdAt-index',
                KeyConditionExpression=Key('taskId').eq(task_id)
            )
            comments = comments_response.get('Items', [])

            # Handle pagination if needed
            while 'LastEvaluatedKey' in comments_response:
                comments_response = comments_table.query(
                    IndexName='taskId-createdAt-index',
                    KeyConditionExpression=Key('taskId').eq(task_id),
                    ExclusiveStartKey=comments_response['LastEvaluatedKey']
                )
                comments.extend(comments_response.get('Items', []))

            # Delete each comment
            for comment in comments:
                comments_table.delete_item(Key={'commentId': comment['commentId']})

        # Delete all tasks
        for task in tasks:
            tasks_table.delete_item(Key={'taskId': task['taskId']})

        # Delete the board
        boards_table.delete_item(Key={'boardId': board_id})

        print(f"Deleted board {board_id} with {len(tasks)} tasks")

        return create_response(200, {
            'message': 'Board deleted successfully',
            'deletedTasks': len(tasks)
        })

    except Exception as e:
        print(f"Error deleting board: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
