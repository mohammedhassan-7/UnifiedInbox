#!/bin/bash

# =============================================================================
# Unified Inbox - Sample Webhook Sender Script
# =============================================================================
# This script sends sample webhook payloads to your local development server
# to test the webhook handling functionality.
#
# Usage:
#   ./send_sample_webhook.sh <channel> [base_url]
#
# Examples:
#   ./send_sample_webhook.sh whatsapp
#   ./send_sample_webhook.sh telegram http://localhost:3001
#   ./send_sample_webhook.sh all
#
# Channels: whatsapp, instagram, messenger, telegram, email, all
# =============================================================================

BASE_URL="${2:-http://localhost:3001}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Unified Inbox - Webhook Test Script  ${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

send_webhook() {
    local channel=$1
    local endpoint=$2
    local payload=$3
    local description=$4

    echo -e "${YELLOW}Sending $description...${NC}"
    
    response=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL$endpoint" \
        -H "Content-Type: application/json" \
        -d "$payload")
    
    http_code=$(echo "$response" | tail -n1)
    body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" -ge 200 ] && [ "$http_code" -lt 300 ]; then
        echo -e "${GREEN}✓ Success ($http_code)${NC}"
        echo "Response: $body"
    else
        echo -e "${RED}✗ Failed ($http_code)${NC}"
        echo "Response: $body"
    fi
    echo ""
}

# WhatsApp text message
whatsapp_text='{
  "object": "whatsapp_business_account",
  "entry": [{
    "id": "BUSINESS_ACCOUNT_ID",
    "changes": [{
      "value": {
        "messaging_product": "whatsapp",
        "metadata": {
          "display_phone_number": "15551234567",
          "phone_number_id": "PHONE_NUMBER_ID"
        },
        "contacts": [{
          "profile": { "name": "John Student" },
          "wa_id": "15559876543"
        }],
        "messages": [{
          "from": "15559876543",
          "id": "wamid.test'$(date +%s)'",
          "timestamp": "'$(date +%s)'",
          "text": { "body": "Hello! I have a question about enrollment for next semester." },
          "type": "text"
        }]
      },
      "field": "messages"
    }]
  }]
}'

# Instagram message
instagram_message='{
  "object": "instagram",
  "entry": [{
    "time": '$(date +%s000)',
    "id": "INSTAGRAM_BUSINESS_ACCOUNT_ID",
    "messaging": [{
      "sender": { "id": "SENDER_IGSID_'$(date +%s)'" },
      "recipient": { "id": "PAGE_IGSID" },
      "timestamp": '$(date +%s000)',
      "message": {
        "mid": "ig_msg_'$(date +%s)'",
        "text": "Hi! Can you tell me more about your summer programs?"
      }
    }]
  }]
}'

# Messenger message
messenger_message='{
  "object": "page",
  "entry": [{
    "id": "PAGE_ID",
    "time": '$(date +%s000)',
    "messaging": [{
      "sender": { "id": "SENDER_PSID_'$(date +%s)'" },
      "recipient": { "id": "PAGE_ID" },
      "timestamp": '$(date +%s000)',
      "message": {
        "mid": "m_msg_'$(date +%s)'",
        "text": "Hello! I saw your ad about the new course offerings. Can you send me more info?"
      }
    }]
  }]
}'

# Telegram message
telegram_message='{
  "update_id": '$(date +%s)',
  "message": {
    "message_id": '$(shuf -i 1-10000 -n 1)',
    "from": {
      "id": 987654321,
      "is_bot": false,
      "first_name": "Alex",
      "last_name": "Johnson",
      "username": "alexj_student"
    },
    "chat": {
      "id": 987654321,
      "first_name": "Alex",
      "last_name": "Johnson",
      "type": "private"
    },
    "date": '$(date +%s)',
    "text": "Hello! I am a prospective student. Can you tell me about application deadlines?"
  }
}'

# Email message
email_message='{
  "from": "parent_'$(date +%s)'@example.com",
  "fromName": "Sarah Parent",
  "to": "admissions@school.edu",
  "subject": "Question about tuition and financial aid",
  "text": "Dear Admissions Team,\n\nI am writing to inquire about tuition costs.\n\nBest regards,\nSarah Parent",
  "messageId": "<msg-'$(date +%s)'@example.com>",
  "date": "'$(date -u +%Y-%m-%dT%H:%M:%SZ)'",
  "attachments": []
}'

case "$1" in
    whatsapp)
        send_webhook "WhatsApp" "/webhooks/whatsapp" "$whatsapp_text" "WhatsApp text message"
        ;;
    instagram)
        send_webhook "Instagram" "/webhooks/instagram" "$instagram_message" "Instagram DM"
        ;;
    messenger)
        send_webhook "Messenger" "/webhooks/messenger" "$messenger_message" "Facebook Messenger message"
        ;;
    telegram)
        send_webhook "Telegram" "/webhooks/telegram" "$telegram_message" "Telegram message"
        ;;
    email)
        send_webhook "Email" "/webhooks/email" "$email_message" "Email message"
        ;;
    all)
        echo -e "${BLUE}Sending webhooks for all channels...${NC}"
        echo ""
        send_webhook "WhatsApp" "/webhooks/whatsapp" "$whatsapp_text" "WhatsApp text message"
        sleep 1
        send_webhook "Instagram" "/webhooks/instagram" "$instagram_message" "Instagram DM"
        sleep 1
        send_webhook "Messenger" "/webhooks/messenger" "$messenger_message" "Facebook Messenger message"
        sleep 1
        send_webhook "Telegram" "/webhooks/telegram" "$telegram_message" "Telegram message"
        sleep 1
        send_webhook "Email" "/webhooks/email" "$email_message" "Email message"
        ;;
    *)
        echo "Usage: $0 <channel> [base_url]"
        echo ""
        echo "Available channels:"
        echo "  whatsapp   - Send WhatsApp webhook"
        echo "  instagram  - Send Instagram DM webhook"
        echo "  messenger  - Send Facebook Messenger webhook"
        echo "  telegram   - Send Telegram webhook"
        echo "  email      - Send Email webhook"
        echo "  all        - Send webhooks for all channels"
        echo ""
        echo "Examples:"
        echo "  $0 whatsapp"
        echo "  $0 telegram http://localhost:3001"
        echo "  $0 all"
        exit 1
        ;;
esac

echo -e "${BLUE}========================================${NC}"
echo -e "${GREEN}Done!${NC}"
