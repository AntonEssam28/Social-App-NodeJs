# DB Design

## User
- Id
- userName
- Email
- Password
- Phone Number
- Gender
- Provider

## Post
- Id
- Content
- userId
- createdAt
- updatedAt
- isDeleted
- commentsCounts
- reactionsCounts
- allowsComments Boolean

## Comments/Reply
- Id
- Content
- userId
- postId
- parentId
- reactionsCounts
- createdAt
- updatedAt
- isDeleted

## Reactions
- Id
- userId
- refId [postId,commentId]
- onModel ['Post','Comment']
- type ENUM('Like','Love','Care','Angry')
- createdAt
- updatedAt

Each user can have one reaction per post or comment. The unique key is
`(userId, refId, onModel)`. `reactionsCount` on posts and comments is adjusted
when a reaction is added or removed.

## Notifications
- notification_id
- recipient_id
- sender_id
- type ENUM('follow','comment','reply','reaction')
- target_id (user, post, or comment ID associated with the activity)
- is_read
- created_at

Notifications are scoped to their recipient. The authenticated API supports
`GET /notifications`, `PATCH /notifications/:notificationId/read`, and
`PATCH /notifications/read-all`.

## Reaction API
- `PUT /reactions/posts/:targetId` with `{ "type": "Like" }` (or Love, Care, Angry)
- `DELETE /reactions/posts/:targetId`
- `PUT /reactions/comments/:targetId` with `{ "type": "Like" }` (or Love, Care, Angry)
- `DELETE /reactions/comments/:targetId`

Creating a comment/reply or a reaction notifies the content owner; following
another user also creates a notification. Self-actions do not create alerts.