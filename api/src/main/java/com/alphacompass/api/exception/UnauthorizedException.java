package com.alphacompass.api.exception;

// 401: we don't know who you are
public class UnauthorizedException extends RuntimeException {

    public UnauthorizedException(String message) {
        super(message);
    }
}
