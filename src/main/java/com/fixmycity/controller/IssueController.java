package com.fixmycity.controller;

import com.fixmycity.model.Comment;
import com.fixmycity.model.Issue;
import com.fixmycity.model.User;
import com.fixmycity.repository.UserRepository;
import com.fixmycity.service.IssueService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/issues")
public class IssueController {

    @Autowired
    private IssueService issueService;

    @Autowired
    private UserRepository userRepository;

    @PostMapping
    public ResponseEntity<?> reportIssue(@RequestBody Map<String, Object> payload) {
        try {
            String title = (String) payload.get("title");
            String description = (String) payload.get("description");
            String category = (String) payload.get("category");
            Double latitude = Double.parseDouble(payload.get("latitude").toString());
            Double longitude = Double.parseDouble(payload.get("longitude").toString());
            String locationName = (String) payload.get("locationName");
            Long reportedById = Long.parseLong(payload.get("reportedById").toString());
            String imageUrl = (String) payload.get("imageUrl");

            Optional<User> userOpt = userRepository.findById(reportedById);
            if (userOpt.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "User not found"));
            }

            Issue issue = new Issue(title, description, category, latitude, longitude, locationName, userOpt.get());
            if (imageUrl != null) {
                issue.setImageUrl(imageUrl);
            }
            Issue saved = issueService.reportIssue(issue);
            return ResponseEntity.ok(saved);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<List<Issue>> getAllIssues() {
        return ResponseEntity.ok(issueService.getAllIssues());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Issue> getIssueById(@PathVariable Long id) {
        return issueService.getIssueById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/upvote")
    public ResponseEntity<?> upvoteIssue(@PathVariable Long id, @RequestBody Map<String, Object> payload) {
        try {
            Long userId = Long.parseLong(payload.get("userId").toString());
            Issue upvoted = issueService.upvoteIssue(id, userId);
            if (upvoted != null) {
                return ResponseEntity.ok(upvoted);
            }
            return ResponseEntity.badRequest().body(Map.of("message", "Could not upvote issue. Check ID details."));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/{id}/resolve")
    public ResponseEntity<?> resolveIssue(@PathVariable Long id, @RequestBody Map<String, Object> payload) {
        try {
            Long officialId = Long.parseLong(payload.get("officialId").toString());
            Issue resolved = issueService.resolveIssue(id, officialId);
            if (resolved != null) {
                return ResponseEntity.ok(resolved);
            }
            return ResponseEntity.badRequest().body(Map.of("message", "Could not resolve issue"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteIssue(@PathVariable Long id) {
        try {
            issueService.deleteIssue(id);
            return ResponseEntity.ok(Map.of("message", "Issue deleted successfully"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/{id}/comments")
    public ResponseEntity<List<Comment>> getComments(@PathVariable Long id) {
        return ResponseEntity.ok(issueService.getComments(id));
    }

    @PostMapping("/{id}/comments")
    public ResponseEntity<?> addComment(@PathVariable Long id, @RequestBody Map<String, Object> payload) {
        try {
            String message = (String) payload.get("message");
            Object authorIdObj = payload.get("authorId");
            Long authorId = authorIdObj != null ? Long.parseLong(authorIdObj.toString()) : null;
            
            Comment comment = issueService.addComment(id, authorId, message, false);
            if (comment != null) {
                return ResponseEntity.ok(comment);
            }
            return ResponseEntity.badRequest().body(Map.of("message", "Could not add comment"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
