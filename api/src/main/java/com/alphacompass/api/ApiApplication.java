package com.alphacompass.api;

import java.time.ZoneId;
import java.util.TimeZone;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.web.config.EnableSpringDataWebSupport;

// VIA_DTO: stable page JSON { content, page: { ... } }
@SpringBootApplication
@EnableSpringDataWebSupport(pageSerializationMode = EnableSpringDataWebSupport.PageSerializationMode.VIA_DTO)
public class ApiApplication {

	public static void main(String[] args) {
		// Lambda runs in UTC; every date and time in the app is Manila time (UTC+8)
		TimeZone.setDefault(TimeZone.getTimeZone(ZoneId.of("Asia/Manila")));
		SpringApplication.run(ApiApplication.class, args);
	}

}
