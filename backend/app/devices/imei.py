def is_valid_imei(value: str) -> bool:
    """15 dígitos con dígito verificador válido (algoritmo de Luhn)."""
    if len(value) != 15 or not value.isdigit():
        return False

    total = 0
    for position, char in enumerate(reversed(value)):
        digit = int(char)
        if position % 2 == 1:
            digit *= 2
            if digit > 9:
                digit -= 9
        total += digit
    return total % 10 == 0
