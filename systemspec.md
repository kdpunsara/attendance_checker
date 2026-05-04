# University Attendance Tracker App

## 1. Overview
The University Attendance Tracker App is a personal productivity application designed to help students track, manage, and analyze their lecture attendance. The app allows users to create a timetable, mark attendance for each lecture, and calculate monthly attendance percentages with detailed insights.

## 2. Objectives
- Provide an easy way to track daily lecture attendance
- Allow users to manage and update their timetable
- Calculate attendance percentage per lecture and overall
- Maintain historical attendance records
- Offer a visual timetable-based interface for quick input

## 3. Target Users
- University students
- Students with fixed lecture schedules

### User Needs
- Simple attendance marking system
- Clear visualization of timetable
- Accurate attendance calculations
- Access to past attendance records

## 4. Features (Functional Requirements)

### 4.1 Timetable Management
- Add lectures to predefined time slots:
  - 8:00 AM – 10:00 AM
  - 10:00 AM – 12:00 PM
  - 1:00 PM – 3:00 PM
  - 3:00 PM – 5:00 PM
- Assign lecture name to each time slot
- Maximum 4 lectures per day
- Edit or delete lectures
- Clear entire timetable

### 4.2 Attendance Marking
- Display timetable in a grid format (days vs time slots)
- Mark each lecture as:
  - Attended
  - Not Attended
- Allow marking per day
- Easy toggle (checkbox or tap-based UI)

### 4.3 Attendance Calculation
- “Calculate Attendance” button
- Calculate attendance for selected month
- Metrics:
  - Total lectures conducted
  - Total attended
  - Attendance percentage
- Lecture-wise attendance percentage
- Overall monthly percentage

### 4.4 Attendance History
- Store attendance records per day
- View past attendance by:
  - Date
  - Week
  - Month
- Detailed view:
  - Lecture name
  - Time slot
  - Attendance status

### 4.5 Dashboard
- Monthly summary:
  - Total attendance %
  - Lecture-wise stats
- Visual indicators (progress bars / charts)

## 5. Non-Functional Requirements

### Performance
- Fast loading (<2 seconds)
- Smooth UI interactions

### Usability
- Simple and intuitive interface
- Timetable-based layout for easy marking

### Scalability
- Support long-term data storage (months/years)

### Reliability
- Data persistence without loss

### Security
- Local data encryption (if storing sensitive info)
- Optional authentication (future feature)

## 6. System Architecture

### Architecture Type
- Client-server (optional) OR local-first app

### Components
- Frontend (UI)
- Backend (optional for cloud sync)
- Database (local or cloud)

## 7. Tech Stack

### Option 1 (Recommended - Mobile App)
- Frontend: Flutter / React Native
- Backend: Firebase (optional)
- Database: Firebase Firestore / SQLite

### Option 2 (Web App)
- Frontend: React.js
- Backend: Node.js + Express
- Database: MongoDB

### Tools
- Version Control: Git + GitHub
- Hosting: Firebase / Vercel / Netlify

## 8. UI/UX Design

### Timetable View (Core Feature)
- Grid layout:
  - Rows: Time slots
  - Columns: Days (Mon–Fri or Mon–Sun)
- Each cell:
  - Lecture name
  - Attendance toggle (✔ / ✖)

### Other Screens
- Dashboard
- History View
- Settings / Timetable Management

### Design Principles
- Minimal clicks
- Clear visual feedback
- Mobile-first design

## 9. Database Design

### Tables / Collections

#### Users (optional)
- id
- name
- email

#### Lectures
- id
- name
- day (Mon–Sun)
- time_slot (1–4)

#### Attendance
- id
- lecture_id
- date
- status (attended / not attended)

## 10. API Endpoints (if backend is used)

### Lectures
- POST /lectures → Add lecture
- GET /lectures → Get timetable
- PUT /lectures/:id → Update lecture
- DELETE /lectures/:id → Delete lecture

### Attendance
- POST /attendance → Mark attendance
- GET /attendance → Get attendance records
- GET /attendance/month → Monthly summary

## 11. Attendance Calculation Logic

### Steps
1. Filter attendance by selected month
2. Count total lectures conducted
3. Count attended lectures
4. Calculate percentage:

### Lecture-wise Calculation
- Group by lecture
- Calculate individual percentages

## 12. Security Considerations
- Validate user input
- Prevent duplicate entries
- Secure API endpoints (if backend used)

## 13. Deployment

### Mobile App
- Android: Play Store
- iOS: App Store

### Web App
- Frontend: Vercel / Netlify
- Backend: Render / Railway

## 14. Future Enhancements
- Reminders for lectures
- Notifications for low attendance
- Cloud sync across devices
- Export reports (PDF/Excel)
- Integration with university systems

## 15. Conclusion
This application provides a structured and user-friendly way for students to track and analyze their attendance. The timetable-based interface ensures ease of use, while detailed analytics help users stay aware of their academic performance.