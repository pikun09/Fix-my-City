package com.fixmycity.controller;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

import java.util.Map;

@Controller
public class WebSocketController {

    // Handles messages sent to "/app/ping" and broadcasts response to "/topic/ping"
    @MessageMapping("/ping")
    @SendTo("/topic/ping")
    public Map<String, String> ping(Map<String, String> message) {
        System.out.println("[WebSocketController] Received WS ping: " + message);
        return Map.of("status", "pong", "timestamp", String.valueOf(System.currentTimeMillis()));
    }
}
