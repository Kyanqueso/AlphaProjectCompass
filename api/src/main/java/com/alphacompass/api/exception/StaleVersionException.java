package com.alphacompass.api.exception;

// 409 stale_version: someone else saved this project first
public class StaleVersionException extends RuntimeException {
    public StaleVersionException(String message) {
        super(message);
    }
}
