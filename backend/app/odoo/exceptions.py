class OdooError(Exception):
    """Base for all Odoo client errors."""

    def __init__(self, message: str, code: int | None = None) -> None:
        super().__init__(message)
        self.code = code


class OdooAuthError(OdooError):
    """Raised when Odoo rejects the API key."""


class OdooNotFoundError(OdooError):
    """Raised when a requested record does not exist."""


class OdooConnectionError(OdooError):
    """Raised when the network call to Odoo fails."""
