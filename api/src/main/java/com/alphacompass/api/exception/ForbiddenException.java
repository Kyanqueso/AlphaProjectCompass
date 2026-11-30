package com.alphacompass.api.exception;

// 403: we know who you are, but you're not allowed to do this
public class ForbiddenException extends RuntimeException {

    public ForbiddenException(String message) {
        super(message);
    }
}
