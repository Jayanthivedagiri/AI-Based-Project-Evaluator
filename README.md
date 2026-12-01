
# AI-Based Student Project Evaluator Assistance System

## Project Overview

The AI-Based Student Project Evaluator Assistance System is a web-based platform designed to assist faculty members, mentors, and evaluators during student project reviews.

The system helps evaluators understand student projects by processing project reports, presentation slides, and student explanations. It provides structured project information and supports evaluators in preparing relevant technical review questions.

The final evaluation decision always remains with the human evaluator.

## Key Features

- Student and evaluator authentication.
- Student project information management.
- PDF project report processing.
- PPT/PPTX presentation extraction.
- Audio processing and transcript support.
- Technical information extraction.
- Identification of missing project information.
- Project-specific review question generation.
- Consistency checking between written and oral explanations.
- Evaluator review workspace.
- Review notes and report generation.

## Technology Stack

### Frontend
- React
- Vite
- Tailwind CSS
- JavaScript

### Backend
- Python
- FastAPI
- Pydantic

### Database
- MongoDB

### Tools
- Visual Studio Code
- Git
- GitHub
- npm

## Project Structure

```text
AI-Based-Project-Evaluator/
│
├── backend/
│   ├── app/
│   │   ├── ai/
│   │   ├── auth/
│   │   ├── processing/
│   │   ├── routes/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── utils/
│   ├── requirements.txt
│   ├── run.py
│   └── .env.example
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

## Prerequisites

Install the following software:

- Python 3.10 or above
- Node.js 18 or above
- npm
- MongoDB
- Git

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Jayanthivedagiri/AI-Based-Project-Evaluator.git
cd AI-Based-Project-Evaluator
```

### 2. Backend Setup

Open a terminal:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Install the Python dependencies:

```bash
pip install -r requirements.txt
```

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Configure the MongoDB connection and other required settings in the `.env` file.

Start the backend:

```bash
python run.py
```

Backend URL:

http://localhost:8000

API documentation:

http://localhost:8000/docs

### 3. Frontend Setup

Open a separate terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the frontend:

```bash
npm run dev
```

Frontend URL:

http://localhost:5173

## Database Configuration

The system uses MongoDB for database management.

Example configuration:

```env
MONGO_URI=mongodb://localhost:27017
MONGO_DB_NAME=evaluator_assistance
```

Make sure MongoDB is running before starting the application.

## Security

- Never upload `.env` files.
- Never expose API keys or passwords.
- Keep authentication secrets private.
- Do not upload private student documents.
- Use `.env.example` for configuration templates.

## Project Objective

The primary objective is to reduce the manual effort involved in academic project evaluation by helping evaluators understand project content, identify missing information, and prepare relevant technical questions.

The platform assists human evaluators and does not replace their judgment.

## Future Enhancements

- Improved multilingual audio processing.
- Enhanced technical information extraction.
- Additional evaluator reporting features.
- Improved live project review capabilities.
- Extended academic evaluation workflows.

## GitHub Repository

https://github.com/Jayanthivedagiri/AI-Based-Project-Evaluator
