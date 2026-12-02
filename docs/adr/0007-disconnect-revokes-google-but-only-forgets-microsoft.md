# Disconnect revokes a Google grant but can only forget a Microsoft one

BR-11 says disconnecting an account revokes its tokens immediately. Google offers an endpoint that revokes a grant, and the hub calls it. Microsoft documents no endpoint an app can call to revoke a user's refresh token, so on a Microsoft Disconnect the hub deletes the tokens and webhook subscriptions it holds at once, tells the User it has done so, and links to Microsoft's own page where the User can remove the hub's permission.

The effect BR-11 is after holds on both: once Disconnect finishes, nothing in the hub can reach the account. Only on Microsoft does the grant itself outlive the Disconnect until the User removes it. A reader comparing the code with the brief will see the Microsoft path skip a revoke call; there is none to make.

## Considered Options

- **Block Disconnect until the User confirms removal on Microsoft's page**: rejected, since the hub cannot check that it happened, so the block would be theatre.
- **Forget the tokens and say nothing**: rejected, since the User would believe the grant was revoked.

## Consequences

- On Google, the hub stops its watch channels before revoking, since stopping a channel needs a working credential.
- The link to Microsoft's consent page for personal accounts is checked when Disconnect is built; the research did not verify it.
