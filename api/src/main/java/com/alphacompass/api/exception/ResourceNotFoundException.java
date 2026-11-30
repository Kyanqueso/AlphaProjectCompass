package com.alphacompass.api.exception;

// 404: the thing asked for doesn't exist (or isn't visible to this user)
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String resource, Object id) {
        super(resource + " not found: " + id);
    }
}
