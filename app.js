import express from "express";
import mysql from "mysql2";
import { Sequelize, DataTypes, where, Op } from "sequelize";
import session from "express-session";
import path from "node:path";
import "dotenv/config";
import bcrypt from "bcryptjs";
import multer  from "multer";
import { Customer, Xendit } from "xendit-node";

const app = express();
const __dirname = import.meta.dirname;

// UPLOADER-START MULTER
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/uploads');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ storage })
// UPLOADER-END MULTER

// MIDDELWARE
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));
app.use(session({
    secret  : process.env.SESSION_SECRET,
    resave  : false,
    saveUninitialized : false,
    cookie: {
        secure: false,
        maxAge: 1000 * 60 * 60 * 24
    }
}));

// SET VIEW ENGINE
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// CONNECTION
const sequelize = new Sequelize(
    process.env.DB,
    process.env.USER,
    process.env.PASSWORD,
    {
    host        : process.env.HOST || 'localhost',
    dialect     : "mysql",
    logging     : false
    }
);

// XENDIT_CONFIG
const xendit = new Xendit({
    secretKey : process.env.XENDIT_SECRET_KEY_EVENTHUB || 'xnd_development_yout-secret-key' 
});

const { Invoice } = xendit;

// MODELS
const Users =  sequelize.define('User', {
    id  : { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name  : { type: DataTypes.STRING(255), allowNull: false },
    email  : { type: DataTypes.STRING(255), allowNull: false, unique: true },
    password  : { type: DataTypes.STRING(255), allowNull: false },
    phone  : { type: DataTypes.STRING(20), allowNull: false },
    role  : { type: DataTypes.STRING(10), defaultValue: 'user' },
    avatar  : { type: DataTypes.STRING(10), allowNull: true }
}, {
    tableName   : 'users',
    timestamps  : true,
    createdAt   : 'created_at',
    updatedAt   : 'updated_at',
});

const Categories = sequelize.define('Categories', 
    {
        id : { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        name : { type: DataTypes.STRING(100), allowNull: false },
        description : { type: DataTypes.TEXT, allowNull: false },
        icon : { type: DataTypes.STRING(50), allowNull: false },
    },
    {
        tableName   : 'categories',
        timestamps  : true,
        createdAt   : 'created_at',
        updatedAt   : false
    }
);

const Events    = sequelize.define('Events', {
    id : {type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true},
    title : {type: DataTypes.STRING(255), allowNull: false},
    description : {type: DataTypes.TEXT, allowNull: false},
    image_path : {type: DataTypes.STRING(255), allowNull: false},
    venue : {type: DataTypes.STRING(255), allowNull: false},
    city : {type: DataTypes.STRING(100), allowNull: false},
    event_date : {type: DataTypes.DATE, allowNull: false},
    event_end_date : {type: DataTypes.DATE, allowNull: false},
    max_attendees : {type: DataTypes.INTEGER, allowNull: false},
    price : {type: DataTypes.DECIMAL(10, 2), allowNull: false},
    available_ticket : { type: DataTypes.INTEGER, allowNull: false },
    is_published : { type: DataTypes.BOOLEAN, allowNull: false }
}, 
{
    tableName   : 'events',
    timestamps  : true,
    createdAt   : 'created_at', 
    updatedAt   : 'updated_at'
});

const Orders    = sequelize.define("Ordes", {
    id : { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    quantity : { type: DataTypes.INTEGER, allowNull: false },
    total_amount : { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    status : { type: DataTypes.ENUM('pending', 'paid', 'canceled', 'expired'), defaultValue: 'pending' },
    xendit_invoice_id : { type: DataTypes.STRING(255) },
    xendit_payment_url : { type: DataTypes.TEXT },
    xendit_expiry_data : { type: DataTypes.DATE },
    external_id : { type: DataTypes.STRING(255) }
},
 {
    tableName   : 'orders',
    timestamps  : true,
    createdAt   : 'created_at', 
    updatedAt   : 'updated_at', 
 });

const Tickets    = sequelize.define("Tickets", {
    id              : { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    ticket_code     : { type: DataTypes.STRING(100), unique: true, allowNull: false },
    barcode_data    : { type: DataTypes.TEXT, allowNull: false },
    attendee_name   : { type: DataTypes.STRING(255), allowNull: false },
    attendee_phone  : { type: DataTypes.STRING(20), allowNull: false },
    is_attended     : { type: DataTypes.BOOLEAN, defaultValue: false },
    attended_at     : { type: DataTypes.DATE },
},
 {
    tableName   : 'tickets',
    timestamps  : true,
    createdAt   : 'created_at', 
    updatedAt   : 'updated_at', 
 });

const EventAttachment    = sequelize.define("EventAttachment",  {
    id              : { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    file_path       : { type: DataTypes.STRING(255), allowNull: false },
    file_type       : { type: DataTypes.ENUM('image', 'document'), defaultValue: 'image'}
},
 {
    tableName   : 'event_attachments',
    timestamps  : true,
    createdAt   : 'created_at', 
    updatedAt   : 'updated_at'
 });

// RELASI
Users.hasMany(Events, {
    foreignKey : 'creator_id',
    onDelete   : 'RESTRICT',
    onUpdate   : "CASCADE"
});
Events.belongsTo(Users, {
    foreignKey  : 'creator_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE' 
});

Categories.hasMany(Events, {
    foreignKey  : 'categories_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE' 
})
Events.belongsTo(Categories, {
    foreignKey  : 'categories_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
});

Users.hasMany(Orders, {
    foreignKey  : 'user_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
})
Orders.belongsTo(Users, {
    foreignKey  : 'user_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
});

Events.hasMany(Orders, {
    foreignKey  : 'event_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
})
Orders.belongsTo(Events, {
    foreignKey  : 'event_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
});

Orders.hasMany(Tickets, {
    foreignKey  : 'order_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
})
Tickets.belongsTo(Orders, {
    foreignKey  : 'order_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
});

Events.hasMany(Tickets, {
    foreignKey  : 'event_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
})
Tickets.belongsTo(Events, {
    foreignKey  : 'event_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
});

Events.hasMany(EventAttachment, {
    foreignKey  : 'event_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
})
EventAttachment.belongsTo(Events, {
    foreignKey  : 'event_id',
    onDelete    : 'RESTRICT',
    onUpdate    : 'CASCADE'
});

// HELPER GAMBAR KOTA
app.locals.getCityImage = (city) => {
    const cityImage = {
        'jakarta': 'https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=500&q=80',
        'jakarta timur': 'https://images.unsplash.com/photo-1555899434-94d1368aa7af?q=80&w=500&auto=format&fit=crop',
        'bandung': 'https://images.unsplash.com/photo-1611638281871-1063d3e76e1f?q=80&w=500&auto=format&fit=crop',
        'surabaya': 'https://images.unsplash.com/photo-1566176553949-872b2a73e04e?q=80&w=500&auto=format&fit=crop',
        'yogyakarta': 'https://images.unsplash.com/photo-1584810359583-96fc3448beaa?q=80&w=500&auto=format&fit=crop',
        'bali': 'https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?q=80&w=500&auto=format&fit=crop',
        'medan': 'https://images.unsplash.com/photo-1596422846543-75c6fc197f07?q=80&w=500&auto=format&fit=crop',
        'semarang': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?q=80&w=500&auto=format&fit=crop',
        'malang': 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?q=80&w=500&auto=format&fit=crop'
    };
    return cityImage[city?.toLowerCase()] || 'https://images.unsplash.com/photo-1584824486509-112e4181ff6b?q=80&w=870&auto=format&fit=crop';
};


// MIDDLEWARE   
const  requiredAuth = (req, res, next) => {
    if(!req.session.user){
        return res.redirect('/login');
    }

    next();
}
const requiredCreator = (req, res, next) => {
     if(!req.session.user || req.session.user.role !== 'creator'){
        return res.redirect('/');
    }

    next();
}

// SYNC TABLE MODEL
async function syncDB(params) {
    try {
        await sequelize.sync();
        console.log('Semua table tersinkronisasi');
    } catch (err) {
        console.log('DB failed to Syncronizing', err);
    }
}

// MAIN SERVER
async function startServer() {
    try {
        await sequelize.authenticate();
        console.log("DB Running !!");

        //SYNC DB
        await syncDB();

        app.listen(process.env.PORT, () => {
            console.log("Running On: http://localhost:" + process.env.PORT)
        });

    }catch(err){
        console.log("gagal terhubung !", err);
    }
}

// CONTROLLER
// ROOT
app.get("/", async(req, res) => {
    try {
        const categories = await Categories.findAll();
        let cities       = [];

        try{
            const citiesData = await Events.findAll({
                attributes : [[Sequelize.fn('DISTINCT', Sequelize.col('city')), 'city']],
                where      : { is_published: true },
                order      : [[ 'city', 'ASC' ]]   
            });

            cities = citiesData.map(c => c.city).filter(city => city);
        }catch(err) {
         console.error('Error Fetching Data :', err);
         cities = ['Jakarta', 'bandung', 'Surabaya', 'Medan']
        }

        const latestEvents = await Events.findAll({
            where : {is_published : true },
            include : [Categories, Users],
            order : [['created_at', 'DESC']],
            limit : 6
        });

        const upComingEvents = await Events.findAll({
            where : {
                is_published : true,
                event_date   : {[Op.gte] : new Date()}
            },
            include : [Categories, Users],
            order   : [['event_date', 'ASC']],
            limit   : 6
        });

        res.render('home', {
            user : req.session.user,
            categories,
            cities: cities,
            latestEvents,
            upComingEvents
        })
    }catch(err){
        console.error(err);
        res.status(500).send('Server Error');
    }
});

// EVENTS
app.get("/events", async(req, res) => {
    try {
        const { category, search, city } = req.query;
        const where = { is_published : true };

        if(category) where.categories_id =  category;
        if(search) where.title = { [Op.like]: `%${search}%` };
        if(city) where.city = city;

        const events = await Events.findAll({
            where,
            include: [Categories, Users],
            order: [[ 'event_date', 'ASC' ]]
        });

        const categories = await Categories.findAll();
        let cities = [];

        try {
            const citiesData = await Events.findAll({
                attributes: [[ Sequelize.fn('DISTINCT', Sequelize.col('city')), 'city' ]],
                where: {is_published: true},
                order: [[ 'city', 'ASC' ]]
            });

            cities = citiesData.map(c => c.city).filter(city => city);
        } catch (error) {
            console.error('Error fetching Data cities:', error);
            cities = ["jakarta", "bandung", "surabaya", 'gianyar', 'yogyakarta']
        }

        res.render("events/index", {
            user: req.session.user,
            events,
            categories,
            cities: cities,
            selectedCategory: category,
            searchQuery: search,
            selectedCity: city
        });
    } catch (error) {
        console.error(error);
        res.status(500).send('Server Error')
    }
});
app.get("/events/create", requiredAuth, requiredCreator, async(req, res) => {
    try {
        const categories = await Categories.findAll();

        res.render('events/create', {
            user : req.session.user,
            categories,
            errors: []
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});
app.post("/events/create", requiredAuth, requiredCreator, upload.single('image'), async(req, res) => {
    try {
        const { title, description, venue, city, event_date, event_end_date, category_id, categories_id, max_attendees, price, available_ticket, available_tickets } = req.body;
        const ticketCount = available_ticket || available_tickets;
        const event = await Events.create({
        title,
        description,
        venue,
        city,
        event_date,
        event_end_date: event_end_date || event_date,
        categories_id: categories_id || category_id,
        max_attendees: max_attendees || ticketCount,
        price,
        available_ticket: ticketCount,
        creator_id: req.session.user.id,
        image_path: req.file ? `uploads/${req.file.filename}` : '',
        is_published: true
        });

        res.redirect(`/events/${event.id}`)
    } catch (error) {
        console.error(error);
        const categories = await  Categories.findAll();
        res.render('events/create', {
            user: req.session.user,
            categories,
            errors: ['Terjadi Kesalahan Saat membuat event'],
            formData: req.body
        });
    }
});
app.get("/events/:id", async (req, res) => {
    try {
        const event = await Events.findByPk(req.params.id, {
            include: [Categories, Users, EventAttachment]
        });

        if(!event) {
            return res.status(404).send("Event Tidak Ditemukan !");
        }

        res.render("events/detail", {
            user: req.session.user,
            event
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error !");
    }
});
//  EVENTS END

// MY-EVENT
app.get("/my-events", requiredAuth, requiredCreator, async(req, res) => {
    try {
        const events = await Events.findAll({
            where   : {creator_id: req.session.user.id},
            include : [Categories],
            order   : [['created_at', 'DESC']] 
        });

        res.render('events/my-event', {
            user: req.session.user,
            events
        });
    } catch (error) {
        console.error(error);
        res.status(500).send('Server Error');
    }
});
app.get("/events/:id/edit", requiredAuth, requiredCreator, async(req, res) => {
    try {
        const event = await Events.findByPk(req.params.id, {
            include: [Categories]
        });

        if(!event || event.creator_id !== req.session.user.id){
            return res.status(403).send('Anda Tidak Diizinkan ')
        }

        const categories = await Categories.findAll();

        res.render("events/edit", {
            user: req.session.user,
            event,
            categories,
            errors: [],
            formData: {}
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

// logika edit
app.post("/events/:id/edit", requiredAuth, requiredCreator, async(req, res) => {
    try {
        const event = await Events.findByPk(req.params.id);

        if(!event || event.creator_id !== req.session.user.id){
            return res.status(403).send("Anda Tidak memiliki Akses kesini !");
        }

        const updatedData = {
            title: req.body.title,
            description: req.body.description,
            venue: req.body.venue,
            city: req.body.city,
            event_date: req.body.event_date,
            event_end_date: req.body.event_end_date || req.body.event_date,
            categories_id: req.body.categories_id || req.body.category_id,
            max_attendees: req.body.max_attendees
        };

        await event.update(updatedData);

        res.redirect(`/events/${event.id}`);
    } catch (err) {
        console.error(err);

        const categories =  await Categories.findAll();
        const event     = await Events.findByPk(req.params.id, {
            include: [  Categories ]
        });

        res.render('events/edit', {
            user: req.session.user,
            event,
            categories,
            errors: ['Terjadi Kesalahan Saat Update Data'],
            formData: req.body
        });
    }
});
// MY-EVENT-END

// PRIVACY
app.get("/privacy-policy", (req, res) => {
    try {
        res.render("privacy", {
            user: req.session.user,
            title: "Privacy Policy - EventHub"
        })
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error !");
    }
});

// TERM OF SERVICE
app.get("/terms", (req, res) => {
    res.render("terms", {
        user: req.session.user,
        title: "Term Of Services - EventHub"
    });
});

// REGSITER
app.get("/register", async(req, res) => {
    res.render("auth/register", {
        user: req.session.user,
        errors: []
    });
});
app.post("/register", async(req, res) => {
    try {
        const { name, email, password, phone, role } = req.body;

        const exitingUser = await Users.findOne({ where: {email: email} });

        if(exitingUser){
            return res.render("auth/register", {
                user: req.session.user,
                errors : ["Email Sudah Terdaftar"],
                formData : req.body
            })
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await Users.create({
            name,
            email,
            password: hashedPassword,
            phone,
            role: role || 'user'
        });

        req.session.user = {
            id : user.id,
            name : user.name,
            email : user.email,
            role : user.role
        };

        res.redirect('/');
    } catch (err) {
        console.error(err);
        return res.render("auth/register", {
            user : req.session.user,
            errors : ["Terjadi Kesalahan Saat Mendaftar"],
            formData : req.body
        });
    }
});

// LOGIN
app.get("/login", async(req, res) => {
    res.render("auth/login", {
        user: req.session.user,
        errors: []
    });
});
app.post("/login", async(req, res) => {
    try {
        const { email, password } = req.body;

        const user =  await Users.findOne({where: {email}});

        if(!user){
            return res.render('auth/login', {
                user: req.session.user,
                errors: ['Email / Password Salah'],
                formData: req.body
            });
        }

        const isValidPassword =  await bcrypt.compare(password, user.password);

        if(!isValidPassword){
            return res.render('auth/login', {
                user: req.session.user,
                errors: ['Password Salah'],
                formData: req.body
            });
        }

        req.session.user = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        }

        res.redirect("/");
    } catch (error) {
        console.error(err);
        return res.render("auth/login", {
            user : req.session.user,
            errors : ["Terjadi Kesalahan Saat Login"],
            formData : req.body
        });
    }
});
app.post("/logout", async(req, res) => {
    req.session.destroy();
    res.redirect("/");
});

// CHECKOUT
app.get("/events/:id/checkout", requiredAuth, async (req, res) => {
    try {
        const event  = await Events.findByPk(req.params.id, {
            include: [Categories, Users]
        });

        if(!event){
            return res.status(404).send("Event Tidak ditemukan");
        }

        res.render('orders/checkout', {
            user: req.session.user,
            event,
            errors: []
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
});

// PROFILE PAGE
app.get("/profile", requiredAuth, async(req, res) => {
    try {
        const user = await Users.findByPk(req.session.user.id);
        const userOrders = await Orders.count({user_id: req.session.user.id});
        const userEvents = await Events.count({creator_id: req.session.user.id});

        res.render('user/profile', {
            user: req.session.user,
            userData: user,
            stats: {
                orders: userOrders,
                events: userEvents
            },
            errors: []
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
});
app.post("/profile", requiredAuth, async(req, res) => {
    try {
        const { name, phone } = req.body;

        await Users.update({name, phone}, { where: { id : req.session.user.id } });

        req.session.user.name = name;

        res.redirect("/profile");

    } catch (err) {
        console.error(err);
        const user = await Users.findByPk(req.session.user.id);
        const userOrders = await Orders.count({user_id: req.session.user.id});
        const userEvents = await Events.count({creator_id: req.session.user.id});

         res.render('user/profile', {
            user: req.session.user,
            userData: user,
            stats: {
                orders: userOrders,
                events: userEvents
            },
            errors: ['Terjadi Kesalahan Saat Update Profile']
        });        
    }
});

// ORDER PAGE
app.get("/my-orders", requiredAuth, async(req, res) => {
    try {
        const orders = await Orders.findAll({ 
            where: { user_id: req.session.user.id },
            include: [ Events ],
            order: [['created_at', 'DESC']]
         });

         res.render("orders/my-orders", {
            user: req.session.user,
            orders
         });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error ');
    }
});

// CHECKOUT
app.post("/events/:id/checkout", requiredAuth, async(req, res) => {
    try {
        const {quantity, attendee_name, attendee_email, attendee_phone  } = req.body;
        const event_id = req.params.id;

        console.log(`checkout data: `, event_id, quantity, attendee_name);
        const event = await Events.findByPk(event_id);

        if(!event){
            return res.status(404).send("Event Tidak ditemukan !");
        }

        if(event.available_tickets < quantity){
            return res.render("orders/checkout", {
                user: req.session.user,
                event,
                errors: ["Jumlah  Tiket Melebihi kuota"],
                formData: req.body
            });
        }

        res.redirect(`/payments/process/${event_id}?quantity=${quantity}&name=${encodeURIComponent(attendee_name)}&email=${encodeURIComponent(attendee_email)}&phone=${encodeURIComponent(attendee_phone)}`);
    } catch (error) {
        console.error(error);
        const event =  await Events.findByPk(req.params.id);

         return res.render("orders/checkout", {
                user: req.session.user,
                event,
                errors: ["Terjadi Kesalahan Saat Proses Checkout"],
                formData: req.body
            });
    }
})
// PAYMENT SUCCESS ROUTE
app.get("/payments/process/:event_id", requiredAuth, async(req, res) => {
    try {
        const { event_id } = req.params;
        const { quantity, name, email, phone } =  req.query;

        const event = await Events.findByPk(event_id);
        if(!event){
            return res.status(404).send("Event Tidak Ditemukan !");
        }

        const total_amount = event.price * quantity;     
        
        // generate unique extrenal ID
        const externalID = `event-order-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

        // create INVOICE
        const invoiceData =  {
            externalId  : externalID,
            amount      : parseFloat(total_amount),
            description: `Pembelian ${quantity} Tiket Untuk : ${event.title} `,
            invoiceDuration: 86400,
            customer    : {
                givenNames  : name,
                email       : email,
                mobileNumber: phone 
            },
            successRedirectUrl  : `http://localhost:${process.env.PORT}/orders/success?order_id=${externalID}`,
            failureRedirectUrl  : `http://localhost:${process.env.PORT}/orders/failed?order_id=${externalID}`,
            currency            : "IDR",
            items               : [
                 {
                    name: event.title,
                    quantity : parseInt(quantity),
                    price : parseFloat(event.price),
                    category : 'Event Ticket'
                 }
            ]
        }

        console.log('creating xendit invoice with data :',invoiceData);

        const xenditResponse = await Invoice.createInvoice({
            data: invoiceData
        });

        // create ORDER
        const order = await Orders.create({
            user_id : req.session.user.id,
            event_id : event_id,
            quantity : parseInt(quantity),
            total_amount : total_amount,
            status : 'pending',
            xendit_invoice_id : xenditResponse.id,
            xendit_payment_url : xenditResponse.invoiceUrl,
            xendit_expiry_data : new Date(xenditResponse.expiryDate),
            external_id     : externalID
        });

        // generate Ticket
        for(let i=0;  i<quantity; i++ ){
            const ticketCode = `TKT-${Date.now()}-${Math.random().toString(36).substring(2, 9).toUpperCase
            ()}`;
            const barcodeData = `EVENT-${event_id}-${ticketCode}-${order.id}`;

            await Tickets.create({
                order_id: order.id,
                event_id: event_id,
                ticket_code : ticketCode,
                barcode_data : barcodeData,
                attendee_name : name,
                attendee_email : email,
                attendee_phone : phone
            });
        }

        await Events.update({
            available_ticket: event.available_ticket - quantity
        }, {
            where : { id : event_id }
        });

        res.redirect(xenditResponse.invoiceUrl);
    } catch (error) {
        console.error("Payment Error: ",error);
        res.status(500).send(`Terjadi Kesalahan saat proses Pembayaran : ${error.message}`);
    }
})
// ORDER SUCCESS PAGE
app.get("/orders/success", requiredAuth, async(req, res) => {
try {
    const { order_id } = req.query;
    console.log("order Id: ", order_id);

    let order = await Orders.findOne({
        where: {
            xendit_invoice_id: order_id
        },
        include: 
        [
            {
                model: Events,
                include: [
                    {
                        model: Users,
                        attributes: ['id', 'name', 'email'] 
                    },{
                        model: Tickets
                    }
                ]
            }
        ]
    });

    // jika order dengan order_id tidak ada, coba dengan external_id
    if(!order){
        console.log("Trying to find by external ID");
         order = await Orders.findOne({
        where: {
            external_id: order_id
        },
        include:[
            {
                model: Events,
                include: [
                    {
                        model: Users,
                        attributes: ['id', 'name', 'email'] 
                    },
                    {
                        model: Tickets
                    }
                ]
            }
        ]
       });
    }

    // update status
    if(order){
        await order.update({status: 'paid'});
        console.log('Update Order status to Paid');
    }

    res.render("orders/success", {
        user: req.session.user,
        order: order,
        message: "Pembayaran Berhasil, Tiket Telah Aktif!"
    });
} catch (error) {
    console.error("console Page Error: ",error);
    // res.status(500).render('error', {
    //     message: "Terjadi Kesalahan",
    //     error: error.message
    // })
}
});

startServer();

