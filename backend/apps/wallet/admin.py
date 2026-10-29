from django.contrib import admin
from .models import Account, Entry, Transaction

admin.site.register([Account, Entry, Transaction])
