"""
Lambda function to delete a task and all associated comments
All authenticated users can delete tasks
"""
import os
import boto3
from boto3.dynamodb.conditions import Key
from utils import create_response, update_board_timestamp

dynamodb = boto3.resource('dynamodb')
tasks_table = dynamodb.Table(os.environ['TASKS_TABLE'])
comments_table = dynamodb.Table(os.environ['COMMENTS_TABLE'])
boards_table = dynamodb.Table(os.environ['BOARDS_TABLE'])


def lambda_handler(event, context):
    """
    Delete a task and all its comments

    DELETE /tasks/{taskId}
    """
    try:
        # Get taskId from path parameters
        task_id = event.get('pathParameters', {}).get('taskId')
        if not task_id:
            return create_response(400, {'error': 'taskId is required'})

        # Check if task exists
        task_response = tasks_table.get_item(Key={'taskId': task_id})
        if 'Item' not in task_response:
            return create_response(404, {'error': 'Task not found'})

        task = task_response['Item']
        board_id = task.get('boardId')

        # Get all comments for this task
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

        # Delete all comments
        for comment in comments:
            comments_table.delete_item(Key={'commentId': comment['commentId']})

        # Delete the task
        tasks_table.delete_item(Key={'taskId': task_id})

        # Update parent board's timestamp
        if board_id:
            update_board_timestamp(boards_table, board_id)

        print(f"Deleted task {task_id} with {len(comments)} comments")

        return create_response(200, {
            'message': 'Task deleted successfully',
            'deletedComments': len(comments)
        })

    except Exception as e:
        print(f"Error deleting task: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
