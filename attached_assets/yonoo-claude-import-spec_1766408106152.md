# Yonoo Claude Chat Import Specification

## Overview
This document provides the technical specification for implementing Claude.ai conversation import into Yonoo, mirroring the existing ChatGPT import flow.

---

## Claude Export Process (User Side)

### How Users Export from Claude.ai:
1. Go to Claude.ai → Settings → Privacy
2. Click "Export data" button
3. Receive email with download link (valid 24 hours)
4. Download ZIP archive containing JSON data

### Export Contents:
The Claude export comes as a **ZIP file** containing:
- `conversations.json` - All conversation data
- User profile data
- Other metadata

---

## Claude JSON Structure

### Top-Level Structure (conversations.json)

```json
[
  {
    "uuid": "conversation-uuid-here",
    "name": "Conversation Title",
    "created_at": "2024-03-19T10:30:00.000Z",
    "updated_at": "2024-03-19T11:45:00.000Z",
    "chat_messages": [
      // Array of message objects
    ]
  },
  // More conversations...
]
```

### Message Object Structure

```json
{
  "uuid": "message-uuid-here",
  "text": "The actual message content here",
  "sender": "human",  // or "assistant"
  "created_at": "2024-03-19T10:30:00.000Z",
  "updated_at": "2024-03-19T10:30:00.000Z",
  "attachments": [],
  "files": []
}
```

### Key Fields Mapping:

| Claude Field | Description | ChatGPT Equivalent |
|-------------|-------------|-------------------|
| `uuid` | Unique conversation ID | `id` |
| `name` | Conversation title | `title` |
| `created_at` | ISO timestamp | `create_time` (Unix) |
| `updated_at` | ISO timestamp | `update_time` (Unix) |
| `chat_messages` | Array of messages | `mapping` (tree structure) |
| `chat_messages[].sender` | "human" or "assistant" | `author.role` ("user"/"assistant") |
| `chat_messages[].text` | Message content | `content.parts[]` |

---

## Comparison: Claude vs ChatGPT Format

### ChatGPT conversations.json Structure:
```json
[
  {
    "id": "35a1fa05-e928-4c39-8ffa-ca74f75b509f",
    "title": "AI Turing Test.",
    "create_time": 1678015311.655875,
    "update_time": 1678015500.123456,
    "mapping": {
      "message-uuid": {
        "id": "message-uuid",
        "message": {
          "author": { "role": "user" },
          "content": { "content_type": "text", "parts": ["message text"] },
          "create_time": 1678015311.655875
        },
        "parent": "parent-uuid",
        "children": ["child-uuid"]
      }
    },
    "current_node": "last-message-uuid"
  }
]
```

### Key Differences:

| Aspect | Claude | ChatGPT |
|--------|--------|---------|
| **Message structure** | Flat array | Tree (mapping with parent/children) |
| **Timestamps** | ISO 8601 strings | Unix timestamps (float) |
| **Sender field** | `sender`: "human"/"assistant" | `author.role`: "user"/"assistant"/"system" |
| **Message content** | Direct `text` field | Nested `content.parts[]` array |
| **File format** | ZIP with conversations.json | ZIP with conversations.json |

---

## Yonoo Import Implementation

### 1. File Upload Flow (Same as ChatGPT)

```
User clicks "Import from ChatGPT, Claude..." 
  → Select "Claude" option
  → Instructions shown:
      1. Open Claude settings (button below)
      2. Find "Export Conversations" and click it
      3. The download starts automatically
      4. Upload the downloaded file here
  → User uploads ZIP or JSON file
  → Yonoo parses and imports
```

### 2. Parser Logic

```javascript
// Detect file type
function detectProvider(data) {
  if (Array.isArray(data)) {
    // Check first conversation structure
    const first = data[0];
    if (first.uuid && first.chat_messages) {
      return 'claude';
    }
    if (first.id && first.mapping) {
      return 'chatgpt';
    }
  }
  return 'unknown';
}

// Parse Claude conversations
function parseClaudeExport(data) {
  return data.map(conv => ({
    id: conv.uuid,
    title: conv.name || 'Untitled Conversation',
    created_at: new Date(conv.created_at).getTime() / 1000, // Convert to Unix
    updated_at: new Date(conv.updated_at).getTime() / 1000,
    messages: conv.chat_messages.map(msg => ({
      id: msg.uuid,
      role: msg.sender === 'human' ? 'user' : 'assistant',
      content: msg.text,
      created_at: new Date(msg.created_at).getTime() / 1000
    }))
  }));
}
```

### 3. ZIP File Handling

```javascript
import JSZip from 'jszip';

async function handleClaudeUpload(file) {
  // Check if it's a ZIP file
  if (file.name.endsWith('.zip')) {
    const zip = await JSZip.loadAsync(file);
    
    // Look for conversations.json in the ZIP
    const conversationsFile = zip.file('conversations.json') 
      || zip.file(/conversations\.json$/i)[0];
    
    if (conversationsFile) {
      const content = await conversationsFile.async('string');
      return JSON.parse(content);
    }
    
    throw new Error('conversations.json not found in ZIP');
  }
  
  // Handle direct JSON upload
  const content = await file.text();
  return JSON.parse(content);
}
```

### 4. Unified Storage Format

Convert both ChatGPT and Claude imports to Yonoo's internal format:

```javascript
// Yonoo internal conversation format
{
  id: string,              // Original ID from provider
  provider: 'chatgpt' | 'claude' | 'gemini',
  title: string,
  created_at: number,      // Unix timestamp
  updated_at: number,      // Unix timestamp
  messages: [
    {
      id: string,
      role: 'user' | 'assistant' | 'system',
      content: string,
      created_at: number
    }
  ]
}
```

---

## UI Components Needed

### 1. Import Modal (Step 1 - Provider Selection)
Already built - shows ChatGPT, Claude, Gemini options

### 2. Instructions Screen (Step 2 - Claude specific)
```
Title: "Get your Claude data"

Instructions:
1. Open Claude settings (button below)
2. Find "Export Conversations" and click it  
3. The download starts automatically
4. Upload the downloaded file here

Info: Claude downloads the file directly to your computer

[Back] [Open Export Page] (links to https://claude.ai/settings/data-privacy-controls)

Already have the file?
[I have my file → Upload now]
```

### 3. Upload & Processing (Step 3)
- Accept .zip or .json files
- Show progress indicator
- Parse and validate structure
- Show success with count of imported conversations

---

## Edge Cases to Handle

1. **Empty conversations** - Skip conversations with no messages
2. **Missing titles** - Use "Untitled Conversation" or first message snippet
3. **Attachments/Files** - Store metadata, note that content may not be available
4. **Large exports** - Stream processing for memory efficiency
5. **Duplicate detection** - Check UUID against existing imports
6. **Invalid JSON** - Graceful error handling with user feedback

---

## Cloudflare Worker Endpoint

If processing server-side via Cloudflare:

```javascript
// POST /api/import/claude
export async function handleClaudeImport(request) {
  const formData = await request.formData();
  const file = formData.get('file');
  
  // Process ZIP or JSON
  const conversations = await parseClaudeFile(file);
  
  // Store to D1 or return for client storage
  return new Response(JSON.stringify({
    success: true,
    count: conversations.length,
    conversations: conversations
  }));
}
```

---

## Testing Checklist

- [ ] ZIP file upload works
- [ ] Direct JSON upload works
- [ ] Conversations display correctly in sidebar
- [ ] Message order is preserved (chronological)
- [ ] Timestamps convert correctly
- [ ] User/Assistant roles display correctly
- [ ] Empty conversations are handled
- [ ] Large exports (100+ conversations) work
- [ ] Duplicate import detection works
- [ ] Error messages are user-friendly

---

## Notes

1. **No API access** - Unlike the ChatGPT flow, there's no way to programmatically fetch Claude history. Users MUST manually export.

2. **Export delay** - Claude sends an email with download link; this can take a few minutes. UI should set expectations.

3. **24-hour expiry** - The download link expires. Users need to download promptly and then upload to Yonoo.

4. **Model info not included** - Claude's official export doesn't include which model was used for each conversation (unlike some third-party exporters).

---

## Quick Reference: Import URL

Direct user to: `https://claude.ai/settings/data-privacy-controls`

Or the simpler path: Claude.ai → Settings → Privacy → Export data
