"""
Shared utility functions for Lambda functions
"""
import json
import uuid
from decimal import Decimal
from datetime import datetime
from typing import Dict, Any, Optional


def decimal_default(obj):
    """
    Helper function to convert Decimal objects to int or float for JSON serialization
    """
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    raise TypeError


def create_response(status_code: int, body: Dict[str, Any]) -> Dict[str, Any]:
    """
    Create a standardized API Gateway response with CORS headers

    Args:
        status_code: HTTP status code
        body: Response body dictionary

    Returns:
        API Gateway response dictionary
    """
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token'
        },
        'body': json.dumps(body, default=decimal_default)
    }


def get_user_from_event(event: Dict[str, Any]) -> Dict[str, str]:
    """
    Extract user information from Cognito authorizer claims

    Args:
        event: API Gateway event

    Returns:
        Dictionary with user_id, username, and name
    """
    try:
        claims = event['requestContext']['authorizer']['claims']
        username = claims.get('cognito:username', '')
        return {
            'user_id': claims.get('sub', ''),
            'username': username,
            'name': claims.get('name', username or 'Unknown')
        }
    except (KeyError, TypeError):
        return {
            'user_id': '',
            'username': '',
            'name': 'Unknown'
        }


def check_permission(event: Dict[str, Any], permission_name: str) -> bool:
    """
    Check if user has a specific custom attribute permission

    Args:
        event: API Gateway event
        permission_name: Name of the custom attribute (e.g., 'canMoveTask', 'isAdmin')

    Returns:
        True if user has permission, False otherwise
    """
    try:
        claims = event['requestContext']['authorizer']['claims']
        custom_attr = f'custom:{permission_name}'
        return claims.get(custom_attr, 'false').lower() == 'true'
    except (KeyError, TypeError):
        return False


def generate_uuid() -> str:
    """
    Generate a UUID string

    Returns:
        UUID string
    """
    return str(uuid.uuid4())


def get_timestamp() -> str:
    """
    Get current ISO 8601 timestamp

    Returns:
        ISO formatted timestamp string
    """
    return datetime.utcnow().isoformat() + 'Z'


def validate_required_fields(data: Dict[str, Any], required_fields: list) -> Optional[str]:
    """
    Validate that all required fields are present in data

    Args:
        data: Dictionary to validate
        required_fields: List of required field names

    Returns:
        Error message if validation fails, None if all fields present
    """
    missing_fields = [field for field in required_fields if field not in data or not data[field]]
    if missing_fields:
        return f"Missing required fields: {', '.join(missing_fields)}"
    return None


def parse_json_body(event: Dict[str, Any]) -> Dict[str, Any]:
    """
    Parse JSON body from API Gateway event

    Args:
        event: API Gateway event

    Returns:
        Parsed JSON dictionary

    Raises:
        ValueError: If body is not valid JSON
    """
    body = event.get('body', '{}')
    if isinstance(body, str):
        try:
            return json.loads(body)
        except json.JSONDecodeError:
            raise ValueError("Invalid JSON in request body")
    return body


def update_board_timestamp(boards_table, board_id: str) -> None:
    """
    Update a board's updatedAt timestamp

    Args:
        boards_table: DynamoDB boards table resource
        board_id: Board ID to update
    """
    try:
        boards_table.update_item(
            Key={'boardId': board_id},
            UpdateExpression='SET updatedAt = :timestamp',
            ExpressionAttributeValues={
                ':timestamp': get_timestamp()
            }
        )
        print(f"Updated board timestamp: {board_id}")
    except Exception as e:
        # Log error but don't fail the operation
        print(f"Warning: Failed to update board timestamp for {board_id}: {str(e)}")
