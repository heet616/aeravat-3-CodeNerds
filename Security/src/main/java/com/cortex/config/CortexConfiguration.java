package com.cortex.config;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * CortexConfiguration: Spring configuration for CORTEX system
 * 
 * Configures:
 * - ChatClient for LLM interactions
 * - ObjectMapper for JSON parsing
 * - Agent beans
 */
@Configuration
public class CortexConfiguration {
    
    /**
     * ChatClient bean for interacting with LLMs
     * Spring AI handles the connection to OpenAI based on application.yml config
     */
    @Bean
    public ChatClient chatClient(ChatClient.Builder builder) {
        return builder.build();
    }
    
    /**
     * ObjectMapper bean for JSON serialization/deserialization
     */
    @Bean
    public ObjectMapper objectMapper() {
        ObjectMapper mapper = new ObjectMapper();
        mapper.findAndRegisterModules();
        mapper.configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        return mapper;
    }
}
