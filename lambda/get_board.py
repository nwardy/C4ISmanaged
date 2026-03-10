"""
Lambda function to get a single board with all tasks
All authenticated users can view boards
"""
import os
import boto3
from boto3.dynamodb.conditions import Key
from utils import create_response

dynamodb = boto3.resource('dynamodb')
boards_table = dynamodb.Table(os.environ['BOARDS_TABLE'])
tasks_table = dynamodb.Table(os.environ['TASKS_TABLE'])


def lambda_handler(event, context):
    """
    Get a single board with all tasks organized by column

    GET /boards/{boardId}
    Returns board details and tasks grouped by column
    """
    try:
        # Get boardId from path parameters
        board_id = event.get('pathParameters', {}).get('boardId')
        if not board_id:
            return create_response(400, {'error': 'boardId is required'})

        # Get board
        board_response = boards_table.get_item(Key={'boardId': board_id})
        board = board_response.get('Item')

        if not board:
            return create_response(404, {'error': 'Board not found'})

        # Get all tasks for this board using GSI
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

        # Group tasks by column
        columns = board.get('columns', ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'])
        tasks_by_column = {column: [] for column in columns}

        for task in tasks:
            column_id = task.get('columnId', 'Backlog')
            if column_id in tasks_by_column:
                tasks_by_column[column_id].append(task)

        # Sort tasks within each column by order
        for column in tasks_by_column:
            tasks_by_column[column].sort(key=lambda x: x.get('order', 0))

        # Add task counts
        board['tasksByColumn'] = tasks_by_column
        board['totalTasks'] = len(tasks)

        print(f"Retrieved board {board_id} with {len(tasks)} tasks")

        return create_response(200, {
            'board': board
        })

    except Exception as e:
        print(f"Error getting board: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
