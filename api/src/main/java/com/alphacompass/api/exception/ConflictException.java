package com.alphacompass.api.exception;

// 409: the request clashes with the current state (duplicate number, round already awaiting, ...)
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
