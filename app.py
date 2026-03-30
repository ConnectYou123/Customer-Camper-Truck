import os
import uuid
import json
from datetime import datetime

from flask import Flask, render_template, request, jsonify, send_from_directory
from flask_sqlalchemy import SQLAlchemy
from werkzeug.utils import secure_filename

app = Flask(__name__)

basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'cuong-camper-dev-key-change-me')
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get(
    'DATABASE_URL', f'sqlite:///{os.path.join(basedir, "instance", "camper.db")}'
)
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['UPLOAD_FOLDER'] = os.path.join(basedir, 'static', 'uploads')
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}

db = SQLAlchemy(app)

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs(os.path.join(basedir, 'instance'), exist_ok=True)


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


# ── Models ───────────────────────────────────────────────

class SiteSettings(db.Model):
    id = db.Column(db.Integer, primary_key=True, default=1)
    hero_image = db.Column(db.String(300), nullable=True)
    about_image = db.Column(db.String(300), nullable=True)

    def to_dict(self):
        return {
            'hero_image': f'/static/uploads/{self.hero_image}' if self.hero_image else None,
            'about_image': f'/static/uploads/{self.about_image}' if self.about_image else None,
        }


class Step(db.Model):
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title = db.Column(db.String(200), nullable=False)
    date = db.Column(db.String(20), nullable=True)
    description = db.Column(db.Text, nullable=True)
    video_url = db.Column(db.String(500), nullable=True)
    sort_order = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    images = db.relationship('StepImage', backref='step', cascade='all, delete-orphan', lazy=True)
    links = db.relationship('StepLink', backref='step', cascade='all, delete-orphan', lazy=True)

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'date': self.date,
            'description': self.description,
            'video_url': self.video_url,
            'sort_order': self.sort_order,
            'images': [img.to_dict() for img in self.images],
            'links': [link.to_dict() for link in self.links],
        }


class StepImage(db.Model):
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    filename = db.Column(db.String(300), nullable=False)
    step_id = db.Column(db.String(36), db.ForeignKey('step.id'), nullable=False)

    def to_dict(self):
        return {'id': self.id, 'filename': self.filename, 'url': f'/static/uploads/{self.filename}'}


class StepLink(db.Model):
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    label = db.Column(db.String(200), nullable=False, default='Link')
    url = db.Column(db.String(500), nullable=False)
    step_id = db.Column(db.String(36), db.ForeignKey('step.id'), nullable=False)

    def to_dict(self):
        return {'id': self.id, 'label': self.label, 'url': self.url}


# ── Seed Data ────────────────────────────────────────────

def seed_demo_data():
    if Step.query.count() > 0:
        return

    demos = [
        {
            'title': 'The Beginning — Picking the Truck',
            'date': '2025-06-15',
            'description': 'Found a solid base truck after weeks of searching. It had low mileage, minimal rust, and the right wheelbase for a camper conversion. The adventure begins here!',
            'links': [{'label': 'Truck Buying Guide', 'url': 'https://www.youtube.com/results?search_query=camper+truck+buying+guide'}],
        },
        {
            'title': 'Stripping & Cleaning the Interior',
            'date': '2025-07-02',
            'description': 'Removed all the old interior panels, cleaned everything down to bare metal. Found a few spots that needed rust treatment. Prep work is everything.',
            'links': [],
        },
        {
            'title': 'Insulation & Vapor Barrier',
            'date': '2025-08-10',
            'description': 'Installed closed-cell spray foam insulation throughout the walls, ceiling, and floor. Added a proper vapor barrier to prevent moisture issues. This is what makes off-grid living comfortable in any weather.',
            'links': [],
        },
        {
            'title': 'Electrical & Solar Planning',
            'date': '2025-09-20',
            'description': 'Designed the full electrical system: 400W solar panels, 200Ah lithium battery bank, 2000W inverter, and a complete 12V distribution panel. Going fully off-grid capable.',
            'links': [{'label': 'Solar Setup Video', 'url': 'https://www.youtube.com/results?search_query=camper+van+solar+setup'}],
        },
    ]
    for i, d in enumerate(demos):
        step = Step(title=d['title'], date=d['date'], description=d['description'], sort_order=i)
        for link_data in d['links']:
            step.links.append(StepLink(label=link_data['label'], url=link_data['url']))
        db.session.add(step)
    db.session.commit()


# ── Routes ───────────────────────────────────────────────

@app.route('/')
def index():
    return render_template('index.html')


# ── API: Steps ───────────────────────────────────────────

@app.route('/api/steps', methods=['GET'])
def get_steps():
    steps = Step.query.order_by(Step.date.asc().nullslast(), Step.created_at.asc()).all()
    return jsonify([s.to_dict() for s in steps])


@app.route('/api/steps', methods=['POST'])
def create_step():
    title = request.form.get('title', '').strip()
    if not title:
        return jsonify({'error': 'Title is required'}), 400

    step = Step(
        title=title,
        date=request.form.get('date', '').strip() or None,
        description=request.form.get('description', '').strip() or None,
        video_url=request.form.get('video_url', '').strip() or None,
    )

    links_json = request.form.get('links', '[]')
    try:
        links_data = json.loads(links_json)
    except json.JSONDecodeError:
        links_data = []
    for ld in links_data:
        if ld.get('url'):
            step.links.append(StepLink(label=ld.get('label', 'Link'), url=ld['url']))

    files = request.files.getlist('images')
    for f in files:
        if f and f.filename and allowed_file(f.filename):
            ext = f.filename.rsplit('.', 1)[1].lower()
            unique_name = f"{uuid.uuid4().hex}.{ext}"
            f.save(os.path.join(app.config['UPLOAD_FOLDER'], unique_name))
            step.images.append(StepImage(filename=unique_name))

    db.session.add(step)
    db.session.commit()
    return jsonify(step.to_dict()), 201


@app.route('/api/steps/<step_id>', methods=['PUT'])
def update_step(step_id):
    step = Step.query.get_or_404(step_id)

    step.title = request.form.get('title', step.title).strip()
    step.date = request.form.get('date', '').strip() or None
    step.description = request.form.get('description', '').strip() or None
    step.video_url = request.form.get('video_url', '').strip() or None

    links_json = request.form.get('links', '[]')
    try:
        links_data = json.loads(links_json)
    except json.JSONDecodeError:
        links_data = []

    StepLink.query.filter_by(step_id=step.id).delete()
    for ld in links_data:
        if ld.get('url'):
            step.links.append(StepLink(label=ld.get('label', 'Link'), url=ld['url']))

    keep_images_json = request.form.get('keep_images', '[]')
    try:
        keep_ids = json.loads(keep_images_json)
    except json.JSONDecodeError:
        keep_ids = []

    for img in list(step.images):
        if img.id not in keep_ids:
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], img.filename)
            if os.path.exists(filepath):
                os.remove(filepath)
            db.session.delete(img)

    files = request.files.getlist('images')
    for f in files:
        if f and f.filename and allowed_file(f.filename):
            ext = f.filename.rsplit('.', 1)[1].lower()
            unique_name = f"{uuid.uuid4().hex}.{ext}"
            f.save(os.path.join(app.config['UPLOAD_FOLDER'], unique_name))
            step.images.append(StepImage(filename=unique_name))

    db.session.commit()
    return jsonify(step.to_dict())


@app.route('/api/steps/<step_id>', methods=['DELETE'])
def delete_step(step_id):
    step = Step.query.get_or_404(step_id)
    for img in step.images:
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], img.filename)
        if os.path.exists(filepath):
            os.remove(filepath)
    db.session.delete(step)
    db.session.commit()
    return jsonify({'ok': True})


# ── API: Site Settings (hero/about images) ───────────────

@app.route('/api/settings', methods=['GET'])
def get_settings():
    settings = SiteSettings.query.get(1)
    if not settings:
        return jsonify({'hero_image': None, 'about_image': None})
    return jsonify(settings.to_dict())


@app.route('/api/settings/about-image', methods=['POST'])
def upload_about_image():
    f = request.files.get('image')
    if not f or not f.filename or not allowed_file(f.filename):
        return jsonify({'error': 'Valid image file required'}), 400

    settings = SiteSettings.query.get(1)
    if not settings:
        settings = SiteSettings(id=1)
        db.session.add(settings)

    if settings.about_image:
        old_path = os.path.join(app.config['UPLOAD_FOLDER'], settings.about_image)
        if os.path.exists(old_path):
            os.remove(old_path)

    ext = f.filename.rsplit('.', 1)[1].lower()
    unique_name = f"about_{uuid.uuid4().hex}.{ext}"
    f.save(os.path.join(app.config['UPLOAD_FOLDER'], unique_name))
    settings.about_image = unique_name
    db.session.commit()
    return jsonify(settings.to_dict())


# ── Init ─────────────────────────────────────────────────

with app.app_context():
    db.create_all()
    seed_demo_data()

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=os.environ.get('FLASK_DEBUG', 'false').lower() == 'true')
