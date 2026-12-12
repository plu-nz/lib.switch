# How panel sign-in works

The panel has no user database and never sees a password. GitHub proves who you are, and the panel then acts with a short-lived token that GitHub issued to you. That token is limited to the repositories where the GitHub App is installed, which should be the instance repository only. This page explains the flow for people adopting the kit. The exact behaviour is specified in [contract.md](contract.md#sign-in-and-session).

## Why a GitHub App

Commits pushed with git are already authenticated by GitHub. The panel is different, because it is a web page served by the Worker. The Worker cannot tell who opened the page, and it holds none of your git credentials. The GitHub App answers two questions for it:

1. **Who is this person?** The "Sign in with GitHub" flow below.
2. **With which credential does the Worker write to the repository?** A user token for that person, so commits and pull requests are authored by them and GitHub applies their own permissions and the branch protection of `main`.

The alternatives are weaker:
- An OAuth App needs the `repo` scope to write to a private repository, which covers every private repository of the user, and its tokens do not expire.
- A personal access token stored in the Worker gives no real sign-in, and every change would carry one account's name.
- Cloudflare Access with a bot token means two access controls to maintain, and commits authored by the bot.

## The flow

```mermaid
sequenceDiagram
    autonumber
    actor You as You (browser)
    participant Panel as Panel (Worker at the instance address)
    participant GitHub as GitHub

    You->>Panel: Click "Sign in with GitHub" (GET /panel/auth/login)
    Note over Panel: Generates a random state and a PKCE verifier,<br/>sealed in the switch_oauth cookie (10 minutes)
    Panel-->>You: Redirect to GitHub (client ID, state, PKCE challenge)
    You->>GitHub: Open github.com/login/oauth/authorize
    GitHub-->>You: Who are you? (password, 2FA or passkey, if not signed in)
    You->>GitHub: Prove it
    GitHub-->>You: Authorize the App? (first time only)
    You->>GitHub: Yes
    GitHub-->>You: Redirect to /panel/auth/callback with a one-time code
    You->>Panel: Code and state
    Note over Panel: Checks the state against the switch_oauth cookie
    Panel->>GitHub: Code + client secret + PKCE verifier
    GitHub-->>Panel: Your access token (about 8 hours) and refresh token
    Panel->>GitHub: Whose token is this? (GET /user)
    GitHub-->>Panel: Your login
    Panel-->>You: Encrypted session cookie (switch_session), redirect to /

    Note over You,GitHub: Afterwards, for every read and change
    You->>Panel: "Turn flag X off" + session cookie
    Panel->>GitHub: Read the repository with your token
    Note over GitHub: Refused if your account cannot read it,<br/>or the App is not installed there
    Panel->>GitHub: Do you have push permission?
    Panel->>GitHub: Commit or pull request with your token (author: you)
    GitHub-->>Panel: OK, or refused by your permissions or branch protection
    Panel-->>You: Done
```

## What protects each step

| Step | Protection | Against |
|---|---|---|
| Proving who you are on GitHub | Your GitHub sign-in (password, 2FA, passkey) | Someone pretending to be you |
| Return to the callback | `state`, checked against the `switch_oauth` cookie | Someone injecting their own sign-in into your session |
| Code exchange | Client secret, known only to GitHub and the Worker | Another site posing as the panel |
| Code exchange | PKCE verifier | Someone who intercepts the one-time code using it |
| Every read and change | Your own token, limited to where the App is installed | Accounts without access to the instance repository |
| Every change | Push permission check, branch protection, and CODEOWNERS on `main` | Changes beyond what your account may do, or that skip review |
| Session | AES-GCM cookie sealed with `SWITCH_SESSION_KEY`; `Secure; HttpOnly; SameSite=Strict; Path=/panel/` | Scripts reading the token, and other sites using your session |
| State-changing requests | `POST` with JSON, matching `Origin`, and `X-Switch-Panel: 1` | Cross-site request forgery |

## Session lifetime

The session lives only in the cookie; the Worker stores nothing. The access token expires after about 8 hours and is refreshed with the refresh token without you noticing. The session ends when you sign out (the panel asks GitHub to revoke the token), when the refresh fails, or when `SWITCH_SESSION_KEY` is rotated with `switch provision --rotate-panel`, which signs everyone out.

Revoking the App's authorization in your GitHub settings, or uninstalling the App, cuts off the panel's access immediately.
