# Relationship Contract — social

## Current writes
- `social.code`
- `social.displayName`
- `social.createdAt`
- `social.enabled`
- `social.friends.{coupleId}`
- `social.friendRequestsIncoming.{coupleId}`
- `social.friendRequestsOutgoing.{coupleId}`

## Current flows
1. Social profile bootstrap creates a code and initial maps.
2. Sending a request writes the incoming request on the target and outgoing request on the sender.
3. Accepting a request writes friendship records on both sides and removes both pending requests.
4. Declining removes the request on both sides.
5. Removing a friend removes the friendship record on both sides.

## Security decision
These operations are naturally transactional and cross-document. Rules should validate that both involved relationship documents are valid, members are authenticated, and the specific request/friend keys being changed match the requested relationship. Prefer trusted backend logic for cross-couple invariants if the system becomes more security-sensitive.
