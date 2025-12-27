# PowerShell script to send sample webhooks to Unified Inbox
# Usage: .\send_sample_webhook.ps1 -Channel <channel> -BaseUrl <url>
# Examples:
#   .\send_sample_webhook.ps1 -Channel whatsapp
#   .\send_sample_webhook.ps1 -Channel telegram -BaseUrl http://localhost:3001
#   .\send_sample_webhook.ps1 -Channel all

param(
    [Parameter(Mandatory=$true)]
    [ValidateSet("whatsapp", "instagram", "messenger", "telegram", "email", "all")]
    [string]$Channel,
    
    [string]$BaseUrl = "http://localhost:3001"
)

$timestamp = [int][double]::Parse((Get-Date -UFormat %s))
$randomId = Get-Random -Minimum 1 -Maximum 10000

function Write-ColorOutput($ForegroundColor) {
    $fc = $host.UI.RawUI.ForegroundColor
    $host.UI.RawUI.ForegroundColor = $ForegroundColor
    if ($args) {
        Write-Output $args
    }
    $host.UI.RawUI.ForegroundColor = $fc
}

function Send-Webhook {
    param(
        [string]$ChannelName,
        [string]$Endpoint,
        [string]$Payload,
        [string]$Description
    )
    
    Write-Host "Sending $Description..." -ForegroundColor Yellow
    
    try {
        $response = Invoke-RestMethod -Uri "$BaseUrl$Endpoint" `
            -Method POST `
            -ContentType "application/json" `
            -Body $Payload `
            -ErrorAction Stop
        
        Write-Host "✓ Success" -ForegroundColor Green
        Write-Host "Response: $($response | ConvertTo-Json -Compress)"
    }
    catch {
        Write-Host "✗ Failed: $($_.Exception.Message)" -ForegroundColor Red
    }
    
    Write-Host ""
}

Write-Host "========================================"
Write-Host "  Unified Inbox - Webhook Test Script  "
Write-Host "========================================"
Write-Host ""

# WhatsApp payload
$whatsappPayload = @"
{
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
          "id": "wamid.test$timestamp",
          "timestamp": "$timestamp",
          "text": { "body": "Hello! I have a question about enrollment for next semester." },
          "type": "text"
        }]
      },
      "field": "messages"
    }]
  }]
}
"@

# Instagram payload
$instagramPayload = @"
{
  "object": "instagram",
  "entry": [{
    "time": $($timestamp)000,
    "id": "INSTAGRAM_BUSINESS_ACCOUNT_ID",
    "messaging": [{
      "sender": { "id": "SENDER_IGSID_$timestamp" },
      "recipient": { "id": "PAGE_IGSID" },
      "timestamp": $($timestamp)000,
      "message": {
        "mid": "ig_msg_$timestamp",
        "text": "Hi! Can you tell me more about your summer programs?"
      }
    }]
  }]
}
"@

# Messenger payload
$messengerPayload = @"
{
  "object": "page",
  "entry": [{
    "id": "PAGE_ID",
    "time": $($timestamp)000,
    "messaging": [{
      "sender": { "id": "SENDER_PSID_$timestamp" },
      "recipient": { "id": "PAGE_ID" },
      "timestamp": $($timestamp)000,
      "message": {
        "mid": "m_msg_$timestamp",
        "text": "Hello! I saw your ad about the new course offerings. Can you send me more info?"
      }
    }]
  }]
}
"@

# Telegram payload
$telegramPayload = @"
{
  "update_id": $timestamp,
  "message": {
    "message_id": $randomId,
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
    "date": $timestamp,
    "text": "Hello! I am a prospective student. Can you tell me about application deadlines?"
  }
}
"@

# Email payload
$emailPayload = @"
{
  "from": "parent_$timestamp@example.com",
  "fromName": "Sarah Parent",
  "to": "admissions@school.edu",
  "subject": "Question about tuition and financial aid",
  "text": "Dear Admissions Team,\n\nI am writing to inquire about tuition costs.\n\nBest regards,\nSarah Parent",
  "messageId": "<msg-$timestamp@example.com>",
  "date": "$(Get-Date -Format 'yyyy-MM-ddTHH:mm:ssZ')",
  "attachments": []
}
"@

switch ($Channel) {
    "whatsapp" {
        Send-Webhook -ChannelName "WhatsApp" -Endpoint "/webhooks/whatsapp" -Payload $whatsappPayload -Description "WhatsApp text message"
    }
    "instagram" {
        Send-Webhook -ChannelName "Instagram" -Endpoint "/webhooks/instagram" -Payload $instagramPayload -Description "Instagram DM"
    }
    "messenger" {
        Send-Webhook -ChannelName "Messenger" -Endpoint "/webhooks/messenger" -Payload $messengerPayload -Description "Facebook Messenger message"
    }
    "telegram" {
        Send-Webhook -ChannelName "Telegram" -Endpoint "/webhooks/telegram" -Payload $telegramPayload -Description "Telegram message"
    }
    "email" {
        Send-Webhook -ChannelName "Email" -Endpoint "/webhooks/email" -Payload $emailPayload -Description "Email message"
    }
    "all" {
        Write-Host "Sending webhooks for all channels..." -ForegroundColor Cyan
        Write-Host ""
        
        Send-Webhook -ChannelName "WhatsApp" -Endpoint "/webhooks/whatsapp" -Payload $whatsappPayload -Description "WhatsApp text message"
        Start-Sleep -Seconds 1
        
        Send-Webhook -ChannelName "Instagram" -Endpoint "/webhooks/instagram" -Payload $instagramPayload -Description "Instagram DM"
        Start-Sleep -Seconds 1
        
        Send-Webhook -ChannelName "Messenger" -Endpoint "/webhooks/messenger" -Payload $messengerPayload -Description "Facebook Messenger message"
        Start-Sleep -Seconds 1
        
        Send-Webhook -ChannelName "Telegram" -Endpoint "/webhooks/telegram" -Payload $telegramPayload -Description "Telegram message"
        Start-Sleep -Seconds 1
        
        Send-Webhook -ChannelName "Email" -Endpoint "/webhooks/email" -Payload $emailPayload -Description "Email message"
    }
}

Write-Host "========================================"
Write-Host "Done!" -ForegroundColor Green
