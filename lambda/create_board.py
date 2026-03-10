"""
Lambda function to create a new board
Admin permission required
"""
import os
import boto3
from utils import (
    create_response,
    get_user_from_event,
    check_permission,
    generate_uuid,
    get_timestamp,
    parse_json_body,
    validate_required_fields
)

dynamodb = boto3.resource('dynamodb')
boards_table = dynamodb.Table(os.environ['BOARDS_TABLE'])


def lambda_handler(event, context):
    """
    Create a new board

    POST /boards
    Body: {
        "name": "Board Name",
        "description": "Board Description"
    }
    """
    try:
        # Check if user is admin
        if not check_permission(event, 'isAdmin'):
            return create_response(403, {
                'error': 'Forbidden: Only admins can create boards'
            })

        # Parse request body
        try:
            body = parse_json_body(event)
        except ValueError as e:
            return create_response(400, {'error': str(e)})

        # Validate required fields
        error = validate_required_fields(body, ['name'])
        if error:
            return create_response(400, {'error': error})

        # Get user info
        user = get_user_from_event(event)

        # Create board
        board = {
            'boardId': generate_uuid(),
            'name': body['name'],
            'description': body.get('description', ''),
            'createdBy': user['user_id'],
            'createdAt': get_timestamp(),
            'columns': ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done']
        }

        # Save to DynamoDB
        boards_table.put_item(Item=board)

        print(f"Board created: {board['boardId']} by user {user['user_id']}")

        return create_response(201, {
            'message': 'Board created successfully',
            'board': board
        })

    except PermissionError as e:
        return create_response(403, {'error': str(e)})
    except ValueError as e:
        return create_response(400, {'error': str(e)})
    except Exception as e:
        print(f"Error creating board: {str(e)}")
        return create_response(500, {'error': 'Internal server error'})
