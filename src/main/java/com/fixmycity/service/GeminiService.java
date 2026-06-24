package com.fixmycity.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;

@Service
public class GeminiService {

    @Value("${gemini.api.key:}")
    private String apiKey;

    public String generateResolutionPlan(String category, String title, String description, String locationName) {
        if (apiKey == null || apiKey.trim().isEmpty() || apiKey.equals("YOUR_GEMINI_API_KEY")) {
            return generateMockPlan(category, title, description, locationName);
        }

        try {
            HttpClient client = HttpClient.newHttpClient();
            String prompt = String.format(
                "You are an AI assistant for Bengaluru's civic resolution system 'Fix My City'. " +
                "An issue has been reported but not responded to by officials within 2 minutes. " +
                "Generate an automated response/initial assessment plan for the government officials and citizen. " +
                "Issue Details:\n" +
                "Category: %s\n" +
                "Title: %s\n" +
                "Description: %s\n" +
                "Location: %s\n\n" +
                "Provide a professional, structured response containing:\n" +
                "1. Initial Automated Assessment\n" +
                "2. Suggested action steps for the local ward office (BBMP)\n" +
                "3. Safety advice or guidelines for citizens in the area.\n" +
                "Keep the response professional, friendly, and structured.",
                category, title, description, locationName
            );

            // Construct Gemini request body
            String jsonPayload = String.format(
                "{\"contents\": [{\"parts\": [{\"text\": \"%s\"}]}]}",
                prompt.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n")
            );

            String url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" + apiKey;

            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(jsonPayload))
                .build();

            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 200) {
                ObjectMapper mapper = new ObjectMapper();
                JsonNode root = mapper.readTree(response.body());
                JsonNode textNode = root.path("candidates").get(0).path("content").path("parts").get(0).path("text");
                if (!textNode.isMissingNode()) {
                    return textNode.asText();
                }
            }
            
            return "[Gemini API Error - Status " + response.statusCode() + "] " + generateMockPlan(category, title, description, locationName);
        } catch (Exception e) {
            return "[AI Simulation Fallback] " + generateMockPlan(category, title, description, locationName);
        }
    }

    private String generateMockPlan(String category, String title, String description, String locationName) {
        StringBuilder plan = new StringBuilder();
        plan.append("🤖 **AI Assistant (FixMyCity Bengaluru Auto-Response)**\n\n");
        plan.append("This ticket has not received an official update within 2 minutes. Gemini AI has automatically generated the following assessment:\n\n");
        
        plan.append("### 1. Initial Assessment\n");
        plan.append(String.format("- **Category**: %s\n", category));
        plan.append(String.format("- **Severity**: High (Needs immediate attention)\n"));
        plan.append(String.format("- **Location**: %s (Bengaluru)\n", locationName != null && !locationName.isEmpty() ? locationName : "Detected Coordinates"));
        plan.append(String.format("- **Summary**: The report of '%s' ('%s') indicates a hazard that could affect public safety, traffic flow, or environmental hygiene.\n\n", title, description));

        plan.append("### 2. Suggested Action Plan for BBMP / Ward Officials\n");
        if ("Pothole".equalsIgnoreCase(category)) {
            plan.append("1. **Dispatch Road Maintenance Team**: Send inspectors from the Bruhat Bengaluru Mahanagara Palike (BBMP) ward office to inspect the reported road section.\n");
            plan.append("2. **Barricading**: Install caution tape or visual barriers if the pothole is deep or invisible at night to prevent accidents.\n");
            plan.append("3. **Cold-Mix Filling**: Apply cold-mix asphalt as a temporary fix within 6 hours, followed by proper hot-mix resurfacing when weather permits.\n");
        } else if ("Traffic".equalsIgnoreCase(category) || "Accident".equalsIgnoreCase(category)) {
            plan.append("1. **Traffic Police Notification**: Alert the Bengaluru Traffic Police (BTP) control room for the coordinates.\n");
            plan.append("2. **CCTV Inspection**: Check nearby camera feeds to verify the bottleneck and dispatch traffic wardens to manual intervention spots.\n");
            plan.append("3. **Emergency Clearance**: If an accident occurred, coordinate with ambulance services and towing vehicles to clear the lane.\n");
        } else if ("Waste".equalsIgnoreCase(category)) {
            plan.append("1. **Garbage Truck Dispatch**: Route the BBMP solid waste management vehicle to clean the garbage blackspot.\n");
            plan.append("2. **Anti-Littering Warning**: Place a warning board and alert the area marshall to monitor illegal dumping.\n");
        } else {
            plan.append("1. **Field Inspection**: Assign a ward engineer to investigate the reported issue and catalog details.\n");
            plan.append("2. **Coordination**: Route the ticket to the respective agency (BESCOM for streetlights, BWSSB for water/sewage, BBMP for roads).\n");
        }
        plan.append("\n### 3. Citizen Safety Advisory\n");
        plan.append("- **Caution**: Please avoid taking photos or videos while driving or standing in active traffic lanes.\n");
        plan.append("- **Commuters**: Maintain extra stopping distance in this area. Go slow, especially if it rains.\n");
        plan.append("- **Verification**: Neighbors and other citizens are encouraged to upvote this ticket if they verify it, increasing its priority score.");
        
        return plan.toString();
    }
}
