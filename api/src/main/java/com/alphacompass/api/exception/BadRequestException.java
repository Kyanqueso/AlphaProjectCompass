package com.alphacompass.api.exception;

// 400: the request breaks a business rule (e.g. PO belongs to a different quotation)
public class BadRequestException extends RuntimeException {

    public BadRequestException(String message) {
        super(message);
    }
}
