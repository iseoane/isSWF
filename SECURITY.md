# Security policy

English | [Español](SECURITY.es.md)

## Supported versions

Only the [latest release](https://github.com/iseoane/isSWF/releases/latest) is supported.

## Report a vulnerability

Do not publish the details of a vulnerability in an issue, a pull request or a comment.

1. Open the [Security tab](https://github.com/iseoane/isSWF/security) of the repository.
2. If it offers **Report a vulnerability**, use it. Only the maintainers see that report.
3. Otherwise, [open an issue](https://github.com/iseoane/isSWF/issues/new) that only asks for a private contact. Say nothing about the problem, the affected part or how to reproduce it.

## What the guards protect

isSWF has guards that refuse risky commands and check records before a merge, push or pull request. They prevent mistakes. They are not a security boundary against a hostile worker: an agent that wants to get around them may find a way. Run agents only on code and with credentials that you are prepared to expose to them.
